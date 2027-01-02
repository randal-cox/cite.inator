/*! cite-inator CSL v0.7.0-preview.2 | MIT | Engine MIT OR Apache-2.0 | See CSL_PROCESSOR_LICENSES.txt */

// node_modules/citeprocx/dist/library.js
var CiteprocError = class extends Error {
  name = "CiteprocError";
  /**
   * `"syntax"` if the input is not well-formed, `"limit"` if it exceeds one of
   * the limits, `"invalid"` if it is wrong in another way, and `"internal"` if
   * there is a bug in this package.
   */
  code;
  /** The byte of the input at which the error is, if it is known. */
  offset;
  constructor(message, code, offset) {
    super(offset === void 0 ? message : `${message} (byte ${offset})`);
    this.code = code;
    this.offset = offset;
  }
};
var encoder = new TextEncoder();
var decoder = new TextDecoder("utf-8", { ignoreBOM: true });
var CODES = { 1: "syntax", 2: "invalid", 3: "limit" };
var RESULT = 0;
var LENGTH = 16;
var FAILURE = 20;
var FIRST_ARGUMENT = 24;
var SCRATCH = 16 * 1024;
var Library = class {
  #exports;
  #scratch;
  #used = FIRST_ARGUMENT;
  /** Arguments that are too large for the scratch memory. */
  #large = [];
  #view;
  #bytes;
  #isBroken = false;
  constructor(module) {
    this.#exports = new WebAssembly.Instance(module).exports;
    if (this.#exports.cpx_abi_version() !== 2) {
      throw new Error("the WebAssembly module does not belong to this version of citeprocx");
    }
    this.#scratch = this.#exports.cpx_memory_new(SCRATCH);
    this.#view = new DataView(this.#exports.memory.buffer);
    this.#bytes = new Uint8Array(this.#exports.memory.buffer);
  }
  get isBroken() {
    return this.#isBroken;
  }
  /** The views become useless when the memory grows. */
  #refresh() {
    const { buffer } = this.#exports.memory;
    if (this.#view.buffer !== buffer) {
      this.#view = new DataView(buffer);
      this.#bytes = new Uint8Array(buffer);
    }
  }
  /** Calls a function that cannot fail. */
  call(name, ...values) {
    if (this.#isBroken) {
      throw new CiteprocError("this object was made before a failure, make a new one", "internal");
    }
    try {
      const result = this.#exports[name](...values) >>> 0;
      this.#refresh();
      return result;
    } catch (cause) {
      this.#isBroken = true;
      const error = new CiteprocError("citeprocx ran out of memory or has a bug", "internal");
      error.cause = cause;
      throw error;
    }
  }
  /** Frees a handle. It is already gone if the instance is broken. */
  free(name, handle) {
    if (!this.#isBroken)
      this.call(name, handle);
  }
  /** Calls a function that takes a place for an error as its last argument. */
  run(name, ...values) {
    const status = this.call(name, ...values, this.#scratch + FAILURE);
    if (status === 0)
      return;
    const error = this.#read(FAILURE);
    const message = this.text("cpx_error_message", error) ?? "unknown error";
    const hasOffset = this.call("cpx_error_offset", error, this.#scratch + LENGTH) !== 0;
    const offset = hasOffset ? this.#read(LENGTH) : void 0;
    this.call("cpx_error_free", error);
    const code = CODES[status];
    if (code !== void 0)
      throw new CiteprocError(message, code, offset);
    if (status === 4)
      throw new TypeError(message);
    throw new CiteprocError(message, "internal");
  }
  /** Calls a function that makes a handle. */
  make(name, ...values) {
    this.run(name, ...values, this.#scratch + RESULT);
    return this.#read(RESULT);
  }
  /** Calls a function that makes several lists of texts, up to four. */
  lists(count, name, ...values) {
    const places = [0, 4, 8, 12].slice(0, count);
    this.run(name, ...values, ...places.map((place) => this.#scratch + place));
    const lists = places.map((place) => this.#read(place));
    try {
      return lists.map((list) => this.texts(list));
    } finally {
      for (const list of lists)
        this.free("cpx_texts_free", list);
    }
  }
  #read(place) {
    return this.#view.getUint32(this.#scratch + place, true);
  }
  /** Runs something that needs arguments in memory, and frees them. */
  with(body) {
    const before = this.#used;
    const largeBefore = this.#large.length;
    try {
      return body();
    } finally {
      this.#used = before;
      for (const [address, size] of this.#large.splice(largeBefore)) {
        if (!this.#isBroken)
          this.call("cpx_memory_free", address, size);
      }
    }
  }
  /** Finds memory for an argument. Only use this within `with`. */
  #reserve(size) {
    if (this.#used + size <= SCRATCH) {
      const address2 = this.#scratch + this.#used;
      this.#used += size + 3 & ~3;
      return address2;
    }
    const address = this.call("cpx_memory_new", size);
    if (address === 0)
      throw new RangeError("there is not enough memory");
    this.#large.push([address, size]);
    return address;
  }
  /** Copies text or bytes. Returns two arguments, which are null for `undefined`. */
  pass(data) {
    if (data === void 0)
      return [0, 0];
    if (typeof data === "string") {
      if (data.length * 3 <= SCRATCH - this.#used) {
        const address2 = this.#scratch + this.#used;
        const target = this.#bytes.subarray(address2, address2 + data.length * 3);
        const { written } = encoder.encodeInto(data, target);
        this.#used += written + 3 & ~3;
        return [address2, written];
      }
      data = encoder.encode(data);
    } else if (!(data instanceof Uint8Array)) {
      data = new Uint8Array(data);
    }
    if (data.length === 0)
      return [0, 0];
    const address = this.#reserve(data.length);
    this.#bytes.set(data, address);
    return [address, data.length];
  }
  /** Copies numbers, for example handles. Returns address and count. */
  passNumbers(numbers) {
    if (numbers.length === 0)
      return [0, 0];
    const address = this.#reserve(numbers.length * 4);
    numbers.forEach((number, i) => {
      this.#view.setUint32(address + i * 4, number, true);
    });
    return [address, numbers.length];
  }
  #decode(address, length) {
    return decoder.decode(this.#bytes.subarray(address, address + length));
  }
  /** Copies a text that belongs to a handle. */
  text(name, ...values) {
    const address = this.call(name, ...values, this.#scratch + LENGTH);
    return address === 0 ? void 0 : this.#decode(address, this.#read(LENGTH));
  }
  /** Copies an array that belongs to a handle. */
  numbers(name, handle, count) {
    const address = count === void 0 ? this.call(name, handle, this.#scratch + LENGTH) : this.call(name, handle);
    const length = count ?? this.#read(LENGTH);
    return Array.from({ length }, (_, i) => this.#view.getUint32(address + i * 4, true));
  }
  /** Copies all texts of a list. */
  texts(list) {
    const count = this.call("cpx_texts_count", list);
    const ends = this.numbers("cpx_texts_offsets", list, count + 1);
    const start = this.call("cpx_texts_data", list, 0);
    const length = ends[count];
    const whole = this.#decode(start, length);
    const isAscii = whole.length === length;
    return Array.from({ length: count }, (_, i) => isAscii ? whole.slice(ends[i], ends[i + 1]) : this.#decode(start + ends[i], ends[i + 1] - ends[i]));
  }
  /** Copies all texts of a new list and frees it. */
  take(list) {
    try {
      return this.texts(list);
    } finally {
      this.free("cpx_texts_free", list);
    }
  }
};
var compiled;
var current;
function setModule(module) {
  compiled ??= module;
}
function hasModule() {
  return compiled !== void 0;
}
function library() {
  if (current === void 0 || current.isBroken) {
    if (compiled === void 0) {
      throw new Error("call `await init()` before anything else of citeprocx");
    }
    current = new Library(compiled);
  }
  return current;
}
var registry = new FinalizationRegistry((free) => {
  free();
});
var Handle = class {
  library;
  address;
  #free;
  constructor(owner, from, address, name) {
    this.library = from;
    this.address = address;
    this.#free = () => {
      from.free(name, address);
    };
    registry.register(owner, this.#free, this);
  }
  free() {
    registry.unregister(this);
    this.#free();
  }
};

// node_modules/citeprocx/dist/data.js
var FORMATS = [
  "html",
  "plain",
  "latex",
  "typst",
  "rtf",
  "markdown",
  "restructuredtext",
  "runs"
];
var AUTHORS = ["shown", "hidden", "only"];
var PARTS = ["locator", "label", "prefix", "suffix"];
function withCitation(lib, citable, body) {
  let cites;
  let note = 0;
  if (typeof citable === "string" || "id" in citable) {
    cites = [citable];
  } else if ("cites" in citable) {
    cites = citable.cites;
    note = citable.note ?? 0;
  } else {
    cites = citable;
  }
  checkNote(note);
  const list = [...cites];
  const handle = lib.call("cpx_citation_new", note);
  try {
    for (const cite of list) {
      lib.with(() => {
        if (typeof cite === "string") {
          lib.run("cpx_citation_add", handle, ...lib.pass(cite));
          return;
        }
        lib.run("cpx_citation_add", handle, ...lib.pass(cite.id));
        PARTS.forEach((part, index) => {
          const value = cite[part];
          if (value)
            lib.run("cpx_citation_set", handle, index, ...lib.pass(value));
        });
        if (cite.authors) {
          const authors = AUTHORS.indexOf(cite.authors);
          if (authors < 0)
            throw new TypeError(`the authors must be one of ${AUTHORS.join(", ")}`);
          lib.run("cpx_citation_set_authors", handle, authors);
        }
      });
    }
    return body(handle);
  } finally {
    lib.free("cpx_citation_free", handle);
  }
}
function checkNote(note) {
  if (!Number.isInteger(note) || note < 0 || note > 4294967295) {
    throw new RangeError(`${note} is no number of a note`);
  }
}
var LIMITS = [
  "xmlBytes",
  "xmlElements",
  "xmlDepth",
  "macroDepth",
  "jsonBytes",
  "jsonDepth",
  "references",
  "renderSteps",
  "averageRenderSteps",
  "disambiguationSteps",
  "averageDisambiguationSteps",
  "outputBytes",
  "documentBytes"
];
function withLimits(lib, limits, body) {
  if (limits === void 0)
    return body(0);
  const handle = lib.call("cpx_limits_new");
  try {
    LIMITS.forEach((name, which) => {
      const value = limits[name];
      if (value === void 0)
        return;
      if (!Number.isInteger(value) || value < 0) {
        throw new RangeError(`the limit ${name} must be a natural number`);
      }
      lib.run("cpx_limits_set", handle, which, Math.min(value, 4294967295));
    });
    return body(handle);
  } finally {
    lib.free("cpx_limits_free", handle);
  }
}
var VERSIONS = ["original", "transliteration", "translation"];
var GROUPS = ["persons", "institutions", "titles", "journals", "publishers", "places"];
function withLanguages(lib, languages, body) {
  const handle = lib.call("cpx_languages_new");
  try {
    const lists = [languages.transliterations, languages.translations, languages.sorting];
    lists.forEach((tags = [], index) => {
      for (const tag of tags) {
        lib.with(() => {
          lib.run("cpx_languages_add", handle, index + 1, ...lib.pass(tag));
        });
      }
    });
    GROUPS.forEach((name, fields) => {
      const group = languages[name];
      if (group === void 0)
        return;
      const main = VERSIONS.indexOf(group.main ?? "original");
      if (main < 0)
        throw new TypeError(`main must be one of ${VERSIONS.join(", ")}`);
      lib.run("cpx_languages_set_main", handle, fields, main);
      VERSIONS.forEach((version, index) => {
        const around = group[version];
        if (around === void 0)
          return;
        lib.with(() => {
          const texts = [...lib.pass(around[0]), ...lib.pass(around[1])];
          lib.run("cpx_languages_show", handle, fields, index, ...texts);
        });
      });
    });
    return body(handle);
  } finally {
    lib.free("cpx_languages_free", handle);
  }
}
var LOOKS = [
  "italic",
  "oblique",
  "bold",
  "light",
  "smallCaps",
  "underline",
  "superscript",
  "subscript",
  "startsPart",
  "paragraph",
  "leftMargin",
  "rightInline",
  "indent"
];
function parseRuns(text2) {
  const lib = library();
  const runs = lib.with(() => lib.make("cpx_runs_parse", ...lib.pass(text2)));
  try {
    const texts = lib.texts(lib.call("cpx_runs_texts", runs));
    const looks2 = lib.numbers("cpx_runs_looks", runs, texts.length);
    const links = lib.texts(lib.call("cpx_runs_links", runs));
    return texts.map((part, i) => ({
      text: part,
      looks: LOOKS.filter((_, bit) => looks2[i] >> bit & 1),
      ...links[i] && { link: links[i] }
    }));
  } finally {
    lib.free("cpx_runs_free", runs);
  }
}

// node_modules/citeprocx/dist/style.js
function jsonOf(references) {
  if (typeof references === "string" || references instanceof Uint8Array || references instanceof ArrayBuffer) {
    return references;
  }
  return JSON.stringify(Symbol.iterator in references ? [...references] : references);
}
var Locale = class _Locale {
  /** @internal */
  handle;
  constructor(lib = library(), address) {
    this.handle = new Handle(this, lib, address, "cpx_locale_free");
  }
  /** Reads a locale file, such as `locales-en-US.xml`. */
  static parse(xml, limits) {
    const lib = library();
    const address = withLimits(lib, limits, (raw) => lib.with(() => lib.make("cpx_locale_parse", ...lib.pass(xml), raw)));
    return new _Locale(lib, address);
  }
  /** The language, such as `"de-AT"`. */
  get lang() {
    return this.handle.library.text("cpx_locale_lang", this.handle.address);
  }
};
var Style = class _Style {
  /** @internal */
  handle;
  constructor(lib = library(), address) {
    this.handle = new Handle(this, lib, address, "cpx_style_free");
  }
  /**
   * Reads and compiles a style file.
   *
   * Many styles for single journals only name another style. For them, `parent`
   * is the address of the one to load instead.
   */
  static parse(xml, limits) {
    const lib = library();
    const address = withLimits(lib, limits, (raw) => lib.with(() => lib.make("cpx_style_parse", ...lib.pass(xml), raw)));
    return new _Style(lib, address);
  }
  #text(name) {
    return this.handle.library.text(name, this.handle.address);
  }
  /** The identifier, usually an address. */
  get id() {
    return this.#text("cpx_style_id") ?? "";
  }
  /** The name for a list of styles. */
  get title() {
    return this.#text("cpx_style_title") ?? "";
  }
  /** The identifier of the style to use instead of this one. */
  get parent() {
    return this.#text("cpx_style_parent");
  }
  /**
   * The language that the style is meant for. If a style only names its parent,
   * pass this language to the document.
   */
  get defaultLocale() {
    return this.#text("cpx_style_default_locale");
  }
  /** Whether citations belong into footnotes or endnotes. */
  get usesNotes() {
    return this.handle.library.call("cpx_style_uses_notes", this.handle.address) !== 0;
  }
  get hasBibliography() {
    return this.handle.library.call("cpx_style_has_bibliography", this.handle.address) !== 0;
  }
  /**
   * Whether all lines of a bibliography entry but the first are indented. The
   * application lays out the entries, so it has to do this, and also what the
   * next three properties tell.
   */
  get hangingIndent() {
    return this.handle.library.call("cpx_style_hanging_indent", this.handle.address) !== 0;
  }
  /** The space between two entries, as a multiple of the height of a line. */
  get entrySpacing() {
    return this.handle.library.call("cpx_style_entry_spacing", this.handle.address);
  }
  /** The distance of the lines, as a multiple of the height of a line. */
  get lineSpacing() {
    return this.handle.library.call("cpx_style_line_spacing", this.handle.address);
  }
  /**
   * Where the first field of an entry stands, such as its number. With `"flush"`,
   * it starts at the margin of the text, and the rest is aligned next to it. With
   * `"margin"`, it stands in the margin.
   */
  get secondFieldAlign() {
    const { library: lib, address } = this.handle;
    const choices = [void 0, "flush", "margin"];
    return choices[lib.call("cpx_style_second_field_align", address)];
  }
  /** Problems that do not keep the style from working. */
  get warnings() {
    const { library: lib, address } = this.handle;
    return lib.take(lib.make("cpx_style_warnings", address));
  }
  /**
   * The languages of the locale files that a document needs, the most important
   * one first. If a file is missing, its terms come from the next one. The codes
   * are safe to use in file names. The language of the document is that of the
   * style unless it is given.
   */
  locales(lang) {
    const { library: lib, address } = this.handle;
    return lib.take(lib.with(() => lib.make("cpx_style_locales", address, ...lib.pass(lang))));
  }
  /**
   * CSL-M: names of modules that could hold rules for these references. Load
   * those that exist, add them with `withModules`, and ask again, because a
   * module can refer to another one.
   */
  modules(references, lang) {
    const { library: lib, address } = this.handle;
    const json = jsonOf(references);
    const list = lib.with(() => lib.make("cpx_references_parse", ...lib.pass(json), 0));
    try {
      return lib.take(lib.with(() => lib.make("cpx_style_modules", address, ...lib.pass(lang), list)));
    } finally {
      lib.free("cpx_references_free", list);
    }
  }
  /** CSL-M: returns a style that also has these modules. */
  withModules(modules, limits) {
    const { library: lib, address } = this.handle;
    const style = new _Style(lib, lib.call("cpx_style_copy", address));
    withLimits(lib, limits, (raw) => {
      for (const [name, xml] of Object.entries(modules)) {
        lib.with(() => {
          const texts = [...lib.pass(name), ...lib.pass(xml)];
          lib.run("cpx_style_add_module", style.handle.address, ...texts, raw);
        });
      }
    });
    return style;
  }
};

// node_modules/citeprocx/dist/document.js
function addresses(lib, style, options) {
  const given = [...options.locales];
  if ([style, ...given].some(({ handle }) => handle.library !== lib)) {
    throw new CiteprocError("the style or a locale was made before a failure", "internal");
  }
  const wanted = style.locales(options.lang);
  if (!given.some(({ lang }) => lang !== void 0 && wanted.includes(lang))) {
    throw new CiteprocError(`none of the locales ${wanted.join(", ")} was given; load their files, or install citeprocx-locales and use \`await withLocales(style)\``, "invalid");
  }
  return given.map(({ handle }) => handle.address);
}
var Document = class _Document {
  #handle;
  #isCurrent = true;
  #isDisposed = false;
  constructor(style, options) {
    const { lang, format = "html", limits } = options;
    const which = FORMATS.indexOf(format);
    if (which < 0)
      throw new TypeError(`the format must be one of ${FORMATS.join(", ")}`);
    const { library: lib, address } = style.handle;
    const locales = addresses(lib, style, options);
    const document = withLimits(lib, limits, (raw) => lib.with(() => {
      const settings = [...lib.pass(lang), ...lib.passNumbers(locales)];
      return lib.make("cpx_document_new", address, ...settings, which, raw);
    }));
    this.#handle = new Handle(this, lib, document, "cpx_document_free");
    if (options.links)
      lib.run("cpx_document_set_links", document, 1);
  }
  /** Frees the document. It cannot be used any more. */
  dispose() {
    if (this.#isDisposed)
      return;
    this.#isDisposed = true;
    this.#handle.free();
  }
  [Symbol.dispose]() {
    this.dispose();
  }
  #open() {
    if (this.#isDisposed)
      throw new Error("the document was disposed of");
    return this.#handle;
  }
  #current() {
    if (!this.#isCurrent) {
      throw new Error("the document has edits, call update() to render them");
    }
    return this.#open();
  }
  #edit(name, values) {
    const { library: lib, address } = this.#open();
    lib.with(() => {
      lib.run(name, address, ...values(lib));
    });
    this.#isCurrent = false;
  }
  #check(index, count = this.length) {
    if (!Number.isInteger(index) || index < 0 || index >= count) {
      throw new RangeError(`there is no citation ${index}`);
    }
    return index;
  }
  /** @internal */
  static renderBibliography(style, references, options) {
    const document = new _Document(style, options);
    const lib = style.handle.library;
    const json = jsonOf(references);
    const list = withLimits(lib, options.limits, (raw) => lib.with(() => lib.make("cpx_references_parse", ...lib.pass(json), raw)));
    try {
      document.#edit("cpx_document_add_references", () => [list]);
      document.setUncited(lib.take(lib.make("cpx_references_ids", list)));
      document.update();
      return document.bibliography();
    } finally {
      lib.free("cpx_references_free", list);
      document.dispose();
    }
  }
  // References and settings
  /** Changes the style and the language, but keeps everything else. */
  setStyle(style, options) {
    const locales = addresses(this.#open().library, style, options);
    this.#edit("cpx_document_set_style", (lib) => [
      style.handle.address,
      ...lib.pass(options.lang),
      ...lib.passNumbers(locales)
    ]);
  }
  /**
   * Adds references. One with a known `id` replaces the old one. They only
   * appear in the bibliography if they are cited or listed as uncited.
   */
  addReferences(references) {
    const json = jsonOf(references);
    this.#edit("cpx_document_add_json", (lib) => lib.pass(json));
  }
  /** Removes a reference that is no longer cited. */
  removeReference(id) {
    this.#edit("cpx_document_remove_reference", (lib) => lib.pass(id));
  }
  /** Sets the references that stand in the bibliography without a citation. */
  setUncited(ids) {
    const list = [...ids];
    this.#edit("cpx_document_set_uncited", (lib) => {
      const texts = list.map((id) => lib.pass(id));
      const [starts] = lib.passNumbers(texts.map(([address]) => address));
      return [starts, ...lib.passNumbers(texts.map(([, length]) => length))];
    });
  }
  /**
   * Sets short forms for titles, places, institutions and numbers. There is a
   * list for each jurisdiction and one for all others:
   * `{ default: { "container-title": { "Journal of Biology": "J. Biol." } } }`
   */
  setAbbreviations(lists) {
    const json = jsonOf(lists);
    this.#edit("cpx_document_set_abbreviations", (lib) => lib.pass(json));
  }
  /** Sets what is shown of fields that the data has in several languages. */
  setLanguages(languages) {
    withLanguages(this.#open().library, languages, (raw) => {
      this.#edit("cpx_document_set_languages", () => [raw]);
    });
  }
  // Citations
  /** The number of citations. */
  get length() {
    const { library: lib, address } = this.#open();
    return lib.call("cpx_document_citation_count", address);
  }
  /**
   * Adds a citation at the end. It can be the `id` of a reference, a cite with
   * a locator, a list of both, or a citation with the number of its note.
   */
  push(citation) {
    withCitation(this.#open().library, citation, (raw) => {
      this.#edit("cpx_document_push_citation", () => [raw]);
    });
  }
  /** Adds a citation in front of the one with this index. */
  insert(index, citation) {
    this.#check(index, this.length + 1);
    withCitation(this.#open().library, citation, (raw) => {
      this.#edit("cpx_document_insert_citation", () => [index, raw]);
    });
  }
  /** Puts another citation at the place of the one with this index. */
  replace(index, citation) {
    this.#check(index);
    withCitation(this.#open().library, citation, (raw) => {
      this.#edit("cpx_document_replace_citation", () => [index, raw]);
    });
  }
  /** Removes a citation. */
  remove(index) {
    this.#check(index);
    this.#edit("cpx_document_remove_citation", () => [index]);
  }
  /** Moves a citation, so that it has the index `to` afterwards. */
  move(from, to) {
    this.#check(from);
    this.#check(to);
    this.#edit("cpx_document_move_citation", () => [from, to]);
  }
  /** Changes the number of the note in which a citation stands. */
  setNote(index, note) {
    this.#check(index);
    checkNote(note);
    this.#edit("cpx_document_set_note", () => [index, note]);
  }
  // Texts
  /**
   * Renders everything that has changed since the last update. If one citation
   * or entry exceeds a limit, the error names it. The document can be used again
   * after the cause is corrected.
   */
  update() {
    const { library: lib, address } = this.#open();
    const raw = lib.make("cpx_document_update", address);
    this.#isCurrent = true;
    try {
      return {
        citations: pairs(lib, raw, "cpx_changes_citations", "cpx_changes_citation_texts"),
        entries: pairs(lib, raw, "cpx_changes_entries", "cpx_changes_entry_texts"),
        order: lib.call("cpx_changes_order", raw) !== 0
      };
    } finally {
      lib.free("cpx_changes_free", raw);
    }
  }
  /** The text of a citation. */
  citation(index) {
    const { library: lib, address } = this.#current();
    return lib.text("cpx_document_citation", address, this.#check(index)) ?? "";
  }
  /** The texts of all citations. */
  citations() {
    const { library: lib, address } = this.#current();
    return lib.take(lib.make("cpx_document_citations", address));
  }
  /** Goes through the texts of all citations. */
  [Symbol.iterator]() {
    return this.citations()[Symbol.iterator]();
  }
  /** The entries, or none if the style has no bibliography. */
  bibliography() {
    const { library: lib, address } = this.#current();
    return entries(lib, address);
  }
  /**
   * Renders a citation without adding it, for example for a preview. The
   * references must belong to the bibliography since the last update.
   */
  render(citation) {
    const { library: lib, address } = this.#current();
    const list = withCitation(lib, citation, (raw) => lib.make("cpx_document_render_citation", address, raw));
    return lib.take(list)[0];
  }
  /**
   * Renders each reference as if it were the only one in a document. This is for
   * lists whose items stand on their own, such as the results of a search. The
   * document does not get the references, and those that it has make no
   * difference.
   *
   * One that exceeds a limit has an error in its place, which is returned and not
   * thrown.
   */
  renderEach(references) {
    const { library: lib, address } = this.#open();
    const json = jsonOf(references);
    const [citations, texts, labels, errors] = lib.with(() => lib.lists(4, "cpx_document_render_each_json", address, ...lib.pass(json)));
    return citations.map((citation, i) => errors[i] ? new CiteprocError(errors[i], "limit") : { citation, text: texts[i], label: labels[i] });
  }
};
function pairs(lib, changes, positions, texts) {
  const indices = lib.numbers(positions, changes);
  const all = lib.texts(lib.call(texts, changes));
  return indices.map((index, i) => ({ index, text: all[i] }));
}
function entries(lib, document) {
  const [ids, texts] = lib.lists(2, "cpx_document_bibliography", document);
  const labels = lib.take(lib.make("cpx_document_labels", document));
  return ids.map((id, i) => ({ id, text: texts[i], label: labels[i] }));
}

// node_modules/citeprocx/dist/index.js
var loading;
async function load(source) {
  if (source instanceof WebAssembly.Module) {
    setModule(source);
  } else if (source instanceof ArrayBuffer || ArrayBuffer.isView(source)) {
    setModule(await WebAssembly.compile(source));
  } else {
    const response = source instanceof Response ? source : await fetch(source);
    if (!response.ok)
      throw new Error(`${response.url}: ${response.status}`);
    const isWasm = response.headers.get("content-type")?.startsWith("application/wasm");
    setModule(isWasm ? await WebAssembly.compileStreaming(response) : await WebAssembly.compile(await response.arrayBuffer()));
  }
}
async function init(source) {
  if (hasModule())
    return;
  loading ??= load(source ?? new URL("./citeprocx.wasm", import.meta.url));
  try {
    await loading;
  } finally {
    loading = void 0;
  }
}

// src/source-types.mjs
var SOURCE_TYPE_IDS = Object.freeze(["article-journal", "book", "thesis", "article", "dataset", "software", "webpage", "report", "chapter", "legislation", "document", "artwork", "image", "personal_communication", "motion_picture", "song"]);
var aliases = Object.freeze({ communication: "personal_communication", video: "motion_picture", audio: "song", web: "webpage" });
var MEDIA_SOURCE_TYPES = Object.freeze(["motion_picture", "song"]);
var SOURCE_FORM_TYPES = Object.freeze([
  { id: "communication", label: "Personal communication", recordType: "personal_communication" },
  { id: "webpage", label: "Website", recordType: "webpage" },
  { id: "video", label: "Video", recordType: "motion_picture" },
  { id: "audio", label: "Audio", recordType: "song" }
].map(Object.freeze));

// src/title-parts.mjs
function normalizeTitleParts(parts, title) {
  if (!Array.isArray(parts) || !parts.length) return [];
  if (!parts.every((p) => p && typeof p.text === "string" && (!p.emphasis || ["italic", "bold"].includes(p.emphasis)))) return [];
  if (parts.map((p) => p.text).join("") !== title) return [];
  return parts.map(({ text: text2, emphasis }) => ({ text: text2, ...emphasis && { emphasis } }));
}
var escape = (value) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function cslTitle(title, parts) {
  const safe = normalizeTitleParts(parts, title);
  return safe.length ? safe.map((p) => p.emphasis ? `<${p.emphasis === "italic" ? "i" : "b"}>${escape(p.text)}</${p.emphasis === "italic" ? "i" : "b"}>` : escape(p.text)).join("") : escape(title);
}

// src/records.mjs
var CACHE_SCHEMA = "citation-inator.cache.v1";
var cleanText = (value) => typeof value === "string" ? value.trim() : "";
var normalizeTags = (value) => [...new Set((Array.isArray(value) ? value : []).filter((tag) => typeof tag === "string" && /^[a-z0-9][a-z0-9-]{0,63}$/.test(tag)))];
var stableId = /^[a-z0-9][a-z0-9.-]{0,159}$/;
var doi = (value) => /^10\.\d{4,9}\/[^\s\u0000-\u001f\u007f<>{}]+$/iu.test(value) && !value.split("/").some((part) => part === "." || part === "..");
var kinds = new Set(SOURCE_TYPE_IDS);
var versions = /* @__PURE__ */ new Set(["version of record", "accepted manuscript", "author preprint", "preprint", "repository dissertation", "dataset", "software release"]);
var integrityStates = /* @__PURE__ */ new Set(["retracted", "corrected", "expression of concern"]);
var locationKinds = /* @__PURE__ */ new Set(["publisher", "repository", "pdf", "preprint", "status", "full-text", "library"]);
function httpsURL(value) {
  try {
    const url = new URL(cleanText(value));
    if (url.protocol === "https:" && !url.username && !url.password) return url.href;
  } catch {
  }
  return "";
}
function validISBN10(value) {
  return /^\d{9}[\dX]$/.test(value) && [...value].reduce((sum, digit, index) => sum + (digit === "X" ? 10 : Number(digit)) * (10 - index), 0) % 11 === 0;
}
function isbn13CheckDigit(stem) {
  const total = [...stem].reduce((sum, digit, index) => sum + Number(digit) * (index % 2 ? 3 : 1), 0);
  return (10 - total % 10) % 10;
}
function normalizeIdentifier(input) {
  if (typeof input !== "string") return null;
  const raw = input.trim();
  if (!raw || raw.length > 2048) return null;
  if (doi(raw)) return { scheme: "doi", value: raw.toLowerCase() };
  if (/^https:\/\//i.test(raw)) return normalizeIdentifier(`url:${raw}`);
  const match = /^([a-z]+):(.*)$/i.exec(raw);
  if (!match) return stableId.test(raw) ? { scheme: "local", value: raw } : null;
  const scheme = match[1].toLowerCase();
  let value = match[2].trim();
  switch (scheme) {
    case "doi":
      return doi(value) ? { scheme, value: value.toLowerCase() } : null;
    case "pmid":
      return /^[1-9]\d{0,11}$/.test(value) ? { scheme, value } : null;
    case "pmcid":
      value = value.toUpperCase();
      return /^PMC[1-9]\d{0,11}$/.test(value) ? { scheme, value } : null;
    case "arxiv":
      value = value.replace(/^arxiv:/i, "");
      return /^(?:\d{4}\.\d{4,5}|[a-z][a-z0-9.-]*\/\d{7})(?:v[1-9]\d*)?$/i.test(value) ? { scheme, value } : null;
    case "issn":
      value = value.replace(/[-\s]/g, "").toUpperCase();
      if (!/^\d{7}[\dX]$/.test(value)) return null;
      if ([...value].reduce((sum, digit, index) => sum + (digit === "X" ? 10 : Number(digit)) * (8 - index), 0) % 11) return null;
      return { scheme, value: value.slice(0, 4) + "-" + value.slice(4) };
    case "isbn": {
      value = value.replace(/[\s-]/g, "").toUpperCase();
      if (/^97[89]\d{10}$/.test(value) && isbn13CheckDigit(value.slice(0, -1)) === Number(value.at(-1))) return { scheme, value };
      if (validISBN10(value)) return { scheme, value };
      return null;
    }
    case "dataset":
    case "software":
      if (doi(value)) return normalizeIdentifier(value);
      return normalizeIdentifier(`url:${value}`);
    case "url": {
      const safe = httpsURL(value);
      if (!safe) return null;
      const { hostname, pathname } = new URL(safe);
      if (["doi.org", "dx.doi.org"].includes(hostname)) {
        try {
          return normalizeIdentifier(`doi:${decodeURIComponent(pathname.slice(1))}`);
        } catch {
          return null;
        }
      }
      if (hostname === "pubmed.ncbi.nlm.nih.gov") {
        const pmid = /^\/(\d+)\/?$/.exec(pathname)?.[1];
        if (pmid) return normalizeIdentifier(`pmid:${pmid}`);
      }
      if (hostname === "pmc.ncbi.nlm.nih.gov" || hostname === "www.ncbi.nlm.nih.gov") {
        const pmc = /^\/(?:pmc\/)?articles\/(PMC\d+)\/?$/.exec(pathname)?.[1];
        if (pmc) return normalizeIdentifier(`pmcid:${pmc}`);
      }
      if (hostname === "arxiv.org") {
        const arxiv = /^\/(?:abs|pdf)\/(.+?)(?:\.pdf)?$/.exec(pathname)?.[1];
        if (arxiv) return normalizeIdentifier(`arxiv:${arxiv}`);
      }
      return { scheme, value: safe };
    }
    case "local":
      return stableId.test(value) ? { scheme, value } : null;
    default:
      return null;
  }
}
var identifierKey = ({ scheme, value }) => `${scheme}:${value}`;
function canonicalIdentifierKey(identifier) {
  const { scheme, value } = identifier;
  if (scheme !== "isbn" || !validISBN10(value)) return identifierKey(identifier);
  const stem = "978" + value.slice(0, -1);
  return `isbn:${stem}${isbn13CheckDigit(stem)}`;
}
function identifierURL(id) {
  if (!id) return "";
  const valid = normalizeIdentifier(identifierKey(id));
  if (!valid) return "";
  const path = valid.value.split("/").map(encodeURIComponent).join("/");
  return {
    doi: `https://doi.org/${path}`,
    pmid: `https://pubmed.ncbi.nlm.nih.gov/${path}/`,
    pmcid: `https://pmc.ncbi.nlm.nih.gov/articles/${path}/`,
    arxiv: `https://arxiv.org/abs/${path}`,
    isbn: `https://search.worldcat.org/search?q=bn%3A${path}`,
    url: valid.value
  }[valid.scheme] || "";
}
function dateParts(value) {
  if (!Array.isArray(value) || !value.length || value.length > 3 || !value.every(Number.isInteger)) return null;
  const [year, month = 1, day = 1] = value;
  if (year < 1e3 || year > 9999 || month < 1 || month > 12 || day < 1 || day > new Date(Date.UTC(year, month, 0)).getUTCDate()) return null;
  return [...value];
}
function stamp(value) {
  const date = cleanText(value);
  return date && Number.isFinite(Date.parse(date)) ? new Date(date).toISOString() : null;
}
function normalizeTextParts(parts) {
  return (Array.isArray(parts) ? parts : []).flatMap((part) => {
    if (typeof part?.text !== "string" || !part.text) return [];
    const href = httpsURL(part.href);
    return [{ text: part.text, ...part.strong === true && { strong: true }, ...["italic", "bold"].includes(part.emphasis) && { emphasis: part.emphasis }, ...href && { href } }];
  });
}
function normalizeChecksum(value) {
  const algorithm = cleanText(value?.algorithm).toLowerCase().replace("-", "");
  const digest = cleanText(value?.value).toLowerCase();
  const lengths = { md5: 32, sha1: 40, sha256: 64, sha384: 96, sha512: 128 };
  if (!lengths[algorithm] || digest.length !== lengths[algorithm] || !/^[a-f0-9]+$/.test(digest)) return null;
  return { algorithm, value: digest, ...cleanText(value.role) && { role: cleanText(value.role) } };
}
function normalizeRecord(input) {
  if (!input || !stableId.test(cleanText(input.id))) throw new TypeError("A stable citation record ID is required.");
  const array = (value) => Array.isArray(value) ? value : [];
  const identifiers = /* @__PURE__ */ new Map();
  for (const item of array(input.identifiers)) {
    if (!item || typeof item.scheme !== "string" || typeof item.value !== "string") continue;
    const id = normalizeIdentifier(identifierKey(item));
    if (id && id.scheme !== "local") identifiers.set(identifierKey(id), id);
  }
  const relatedIdentifiers = array(input.relatedIdentifiers).flatMap((item) => {
    const label = cleanText(item?.label);
    const value = cleanText(item?.value);
    const authority = cleanText(item?.authority);
    return label && value && authority ? [{ label, value, authority }] : [];
  });
  const people = (value) => array(value).flatMap((author) => {
    const literal = cleanText(author?.literal);
    const family = cleanText(author?.family);
    const given = cleanText(author?.given);
    const short = cleanText(author?.short);
    const suffix = cleanText(author?.suffix);
    const id = cleanText(author?.id);
    return literal ? [{ literal, ...short && { short } }] : family ? [{ family, ...given && { given }, ...suffix && { suffix }, ...short && { short }, ...id && { id } }] : [];
  });
  const authors = people(input.authors), editors = people(input.editors), translators = people(input.translators), directors = people(input.directors);
  const locations = array(input.locations).flatMap((location) => {
    const url = httpsURL(location?.url);
    const provider = cleanText(location?.provider);
    const verifiedAt = stamp(location?.verifiedAt);
    if (!url || !provider || !locationKinds.has(location.kind)) return [];
    if (["pdf", "preprint"].includes(location.kind) && !verifiedAt) return [];
    return [{
      kind: location.kind,
      url,
      provider,
      verifiedAt,
      version: versions.has(location.version) ? location.version : null,
      service: /^[a-z0-9][a-z0-9-]{0,63}$/.test(location.service || "") ? location.service : null,
      access: ["open", "subscription", "purchase", "loan"].includes(location.access) ? location.access : "unknown"
    }];
  });
  const provenance = array(input.provenance).flatMap((source) => {
    const provider = cleanText(source?.provider);
    return provider ? [{
      provider,
      url: httpsURL(source.url),
      retrievedAt: stamp(source.retrievedAt),
      note: cleanText(source.note),
      ...normalizeChecksum(source.checksum) && { checksum: normalizeChecksum(source.checksum) },
      ...Array.isArray(source.checksums) && { checksums: source.checksums.map(normalizeChecksum).filter(Boolean) }
    }] : [];
  });
  const title = cleanText(input.title);
  const citationParts = normalizeTextParts(input.citationParts);
  const abstract = cleanText(input.abstract?.text);
  const abstractSource = cleanText(input.abstract?.source);
  const optional = ["inlineAuthor", "jurisdiction", "number", "session", "legalCitation"];
  const originalIssued = dateParts(input.originalIssued);
  const state = ["resolved", "partial", "unresolved"].includes(input.state) ? input.state : "unresolved";
  const textFields = ["containerTitle", "publisher", "volume", "issue", "pages", "articleNumber", "edition", "publisherPlace", "containerAbbreviation", "apaTitle", "original", "note", "citationText", "unresolvedText", "releaseVersion", "medium", "dimensions", "holdingInstitution", "accession", "platform", "rightsHolder", "creatorAttribution", "displayDate", "description"];
  return {
    id: input.id.trim(),
    type: kinds.has(input.type) ? input.type : "document",
    state: title || input.type === "personal_communication" && authors.length ? state : state === "partial" && citationParts.length ? "partial" : "unresolved",
    ...input.license && cleanText(input.license.name) && {
      license: { name: cleanText(input.license.name), url: httpsURL(input.license.url) }
    },
    ...Array.isArray(input.contributors) && {
      contributors: input.contributors.flatMap((person) => {
        const name = cleanText(person?.name), role = cleanText(person?.role);
        return name && role ? [{ name, role }] : [];
      })
    },
    title,
    ...Object.fromEntries(["title", "containerTitle"].flatMap((field) => {
      const parts = normalizeTitleParts(input[field + "Parts"], cleanText(input[field]));
      return parts.length ? [[field + "Parts", parts]] : [];
    })),
    authors,
    ...editors.length && { editors },
    ...translators.length && { translators },
    ...directors.length && { directors },
    identifiers: [...identifiers.values()],
    locations,
    provenance,
    ...Array.isArray(input.tags) && { tags: normalizeTags(input.tags) },
    ...relatedIdentifiers.length && { relatedIdentifiers },
    citationParts,
    ...input.authorsComplete === false && { authorsComplete: false },
    ...Array.isArray(input.listAnnotationParts) && { listAnnotationParts: normalizeTextParts(input.listAnnotationParts) },
    ...Object.fromEntries(optional.map((field) => [field, cleanText(input[field])]).filter(([, value]) => value)),
    issued: dateParts(input.issued),
    ...dateParts(input.accessed) && { accessed: dateParts(input.accessed) },
    ...dateParts(input.updated) && { updated: dateParts(input.updated) },
    ...originalIssued && { originalIssued },
    online: dateParts(input.online),
    print: dateParts(input.print),
    retrievedAt: stamp(input.retrievedAt),
    version: versions.has(input.version) ? input.version : null,
    integrity: integrityStates.has(input.integrity?.state) && (httpsURL(input.integrity?.url) || cleanText(input.integrity?.source)) ? {
      state: input.integrity.state,
      source: cleanText(input.integrity.source),
      url: httpsURL(input.integrity.url)
    } : null,
    abstract: abstract && abstractSource ? {
      text: abstract,
      source: abstractSource,
      ...input.abstract.kind === "excerpt" && { kind: "excerpt" },
      ...httpsURL(input.abstract.url) && { url: httpsURL(input.abstract.url) }
    } : null,
    ...Object.fromEntries(textFields.map((field) => [field, cleanText(input[field])]))
  };
}
function readCache(input) {
  if (input?.schema !== CACHE_SCHEMA || !Array.isArray(input.records)) throw new TypeError("Unsupported citation cache schema.");
  const byId = /* @__PURE__ */ new Map();
  const byIdentifier = /* @__PURE__ */ new Map();
  for (const raw of input.records) {
    const record = normalizeRecord(raw);
    if (byId.has(record.id)) throw new Error(`Duplicate record ID ${record.id}.`);
    byId.set(record.id, record);
    for (const identifier of record.identifiers) {
      const key = canonicalIdentifierKey(identifier);
      const existing = byIdentifier.get(key);
      if (existing && existing !== record) throw new Error(`Conflicting records for ${key}.`);
      byIdentifier.set(key, record);
      byIdentifier.set(identifierKey(identifier), record);
    }
  }
  return { byId, byIdentifier };
}
function toCSL(record) {
  const id = (scheme) => record.identifiers.find((item) => item.scheme === scheme)?.value;
  const date = (parts) => parts && { "date-parts": [parts] };
  return Object.fromEntries(Object.entries({
    id: record.id,
    type: ["artwork", "image"].includes(record.type) ? "graphic" : record.type,
    title: cslTitle(record.title, record.titleParts),
    author: record.authors.map(({ id: id2, short, ...author }) => author),
    ...record.editors?.length && { editor: record.editors.map(({ id: id2, short, ...person }) => person) },
    ...record.translators?.length && { translator: record.translators.map(({ id: id2, short, ...person }) => person) },
    ...record.directors?.length && { director: record.directors.map(({ id: id2, short, ...person }) => person) },
    ...record.accessed && { accessed: date(record.accessed) },
    ...record.type === "personal_communication" && record.medium && { genre: record.medium },
    jurisdiction: record.jurisdiction,
    number: record.number,
    "original-date": date(record.originalIssued),
    "container-title": record.containerTitle && cslTitle(record.containerTitle, record.containerTitleParts),
    publisher: record.publisher || (["motion_picture", "song"].includes(record.type) ? record.platform : void 0),
    "publisher-place": record.publisherPlace,
    volume: record.volume,
    issue: record.issue,
    page: record.pages || record.articleNumber,
    note: [record.note, record.creatorAttribution && "Creator attribution: " + record.creatorAttribution, ...(record.contributors || []).map((person) => person.role + ": " + person.name)].filter(Boolean).join(" \xB7 "),
    medium: record.type === "personal_communication" ? void 0 : record.medium,
    dimensions: record.dimensions,
    archive: record.holdingInstitution,
    archive_location: record.accession,
    "copyright": record.rightsHolder,
    "issued": record.displayDate ? { literal: record.displayDate } : date(record.issued),
    edition: record.edition,
    ...record.releaseVersion && { version: record.releaseVersion },
    DOI: id("doi"),
    ISBN: id("isbn"),
    PMID: id("pmid"),
    PMCID: id("pmcid"),
    URL: identifierURL(record.identifiers.find((item) => item.scheme === "doi")) || id("url") || record.locations.find((item) => ["publisher", "repository"].includes(item.kind))?.url
  }).filter(([, value]) => value));
}

// src/source-fields.mjs
var SOURCE_FIELDS = /* @__PURE__ */ new Set(["type", "person", "organization", "director", "director-literal", "title", "date", "url", "site", "platform", "description", "accessed", "updated", "medium"]);
var INLINE_SOURCE_FIELDS = new Set([...SOURCE_FIELDS].filter((field) => field !== "medium"));
function seconds(value) {
  if (!/^(?:\d+:){0,2}\d+(?:\.\d{1,3})?$/.test(value)) throw new TypeError("Use seconds, MM:SS or HH:MM:SS for a media time.");
  const parts = value.split(":").map(Number);
  if (parts.length > 1 && parts.at(-1) >= 60 || parts.length === 3 && parts[1] >= 60) throw new TypeError("Minutes and seconds after a colon must be below 60.");
  const total = parts.reduce((sum, value2) => sum * 60 + value2, 0);
  if (!Number.isFinite(total) || !Number.isSafeInteger(Math.round(total * 1e3))) throw new RangeError("Media time is too large.");
  return total;
}
function timeLabel(value) {
  const millis = Math.round(value * 1e3), total = Math.floor(millis / 1e3), hours = Math.floor(total / 3600), minutes = Math.floor(total / 60) % 60;
  const tail = String(total % 60).padStart(2, "0") + (millis % 1e3 ? "." + String(millis % 1e3).padStart(3, "0").replace(/0+$/, "") : "");
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${tail}` : `${String(Math.floor(total / 60)).padStart(2, "0")}:${tail}`;
}
function parseSourceTime(value) {
  if (value && typeof value === "object") {
    if (!Number.isFinite(value.startSeconds) || value.startSeconds < 0 || value.endSeconds !== void 0 && (!Number.isFinite(value.endSeconds) || value.endSeconds <= value.startSeconds)) throw new TypeError("Use a valid source time or range.");
    value = String(value.startSeconds) + (value.endSeconds !== void 0 ? ".." + value.endSeconds : "");
  }
  if (typeof value !== "string" || value.length > 80) throw new TypeError("Supply a media time or range.");
  const parts = value.trim().split(/\s*(?:–|—|\.\.|-)\s*/);
  if (parts.length < 1 || parts.length > 2 || parts.some((x) => !x)) throw new TypeError("Use one media time or a start\u2013end range.");
  const startSeconds = seconds(parts[0]), endSeconds = parts.length === 2 ? seconds(parts[1]) : void 0;
  if (endSeconds !== void 0 && endSeconds <= startSeconds) throw new TypeError("The end time must follow the start time.");
  return { startSeconds, ...endSeconds !== void 0 && { endSeconds }, label: timeLabel(startSeconds) + (endSeconds !== void 0 ? "\u2013" + timeLabel(endSeconds) : "") };
}

// src/csl-formatter.mjs
var forms = /* @__PURE__ */ new Map([["parenthetical", "shown"], ["suppress-author", "hidden"], ["author-only", "only"]]);
var customFields = ["inlineAuthor", "citationText", "citationParts", "legalCitation", "apaTitle"];
var looks = /* @__PURE__ */ new Set(["italic", "oblique", "bold", "light", "smallCaps", "underline", "superscript", "subscript", "startsPart", "paragraph", "leftMargin", "rightInline", "indent"]);
function text(value, name, { empty = false } = {}) {
  if (typeof value !== "string" || !empty && !value.trim() || value.length > 1e6) throw new TypeError(`Supply ${name} as text.`);
  return value;
}
function runsOf(encoded) {
  return parseRuns(encoded).map((run) => ({ text: run.text, looks: run.looks.filter((look) => looks.has(look)), ...httpsURL(run.link) && { href: httpsURL(run.link) } }));
}
function output(encoded) {
  const runs = runsOf(encoded);
  return { text: runs.map((run) => run.text).join(""), runs };
}
function citeOf(item, index) {
  if (!item || typeof item !== "object" || Array.isArray(item)) throw new TypeError("Supply citation items with recordId.");
  const record = index.get(item.recordId);
  if (!record) throw new TypeError(`Unknown citation record ${String(item.recordId)}.`);
  const allowed = /* @__PURE__ */ new Set(["recordId", "form", "locator", "locatorKind", "time", "prefix", "suffix"]);
  if (Object.keys(item).some((key) => !allowed.has(key))) throw new TypeError("Use supported CSL citation fields.");
  const form = item.form === void 0 ? "parenthetical" : item.form;
  if (!forms.has(form)) throw new TypeError("This formatter supports parenthetical, suppress-author and author-only citations.");
  let time;
  if (item.time !== void 0) {
    if (!["motion_picture", "song"].includes(record.type)) throw new TypeError("Use time only with a video or audio source.");
    if (item.locator !== void 0) throw new TypeError("Use time or locator, not both.");
    time = parseSourceTime(item.time);
  }
  const cite = { id: record.id, authors: forms.get(form) };
  for (const key of ["locator", "prefix", "suffix"]) if (item[key] !== void 0) cite[key] = text(item[key], key, { empty: key !== "locator" });
  if (item.locatorKind !== void 0) {
    if (item.locator === void 0) throw new TypeError("Supply a locator with its kind.");
    cite.label = text(item.locatorKind, "locator kind");
  }
  if (time) {
    cite.label = "timestamp";
    cite.locator = time.label;
  }
  return { cite, item: { recordId: record.id, ...time && { time: { startSeconds: time.startSeconds, ...time.endSeconds !== void 0 && { endSeconds: time.endSeconds } } } } };
}
async function createCSLFormatter({ styleXML, localeXML = [], lang, wasm, limits } = {}) {
  text(styleXML, "CSL style XML");
  if (!Array.isArray(localeXML) || localeXML.some((xml) => typeof xml !== "string")) throw new TypeError("Supply locale XML as an array of strings.");
  if (lang !== void 0) text(lang, "locale language");
  await init(wasm);
  const style = Style.parse(styleXML, limits), locales = localeXML.map((xml) => Locale.parse(xml, limits));
  if (style.parent) throw new TypeError("Supply an independent CSL style, not a style linking to a parent.");
  const required = style.locales(lang);
  const supplied = new Set(locales.map((locale) => locale.lang));
  for (const locale of required) if (!supplied.has(locale)) throw new TypeError(`Supply the required CSL locale ${locale}.`);
  return Object.freeze({
    processor: "citeprocx@0.6.0",
    style: Object.freeze({ id: style.id, title: style.title, usesNotes: style.usesNotes, hasBibliography: style.hasBibliography }),
    format({ records, citations = [], uncited = [] } = {}) {
      if (!Array.isArray(records) || !Array.isArray(citations) || !Array.isArray(uncited)) throw new TypeError("Supply records, citations and uncited arrays.");
      if (records.length > 1e4 || citations.length > 1e4 || uncited.length > 1e4) throw new TypeError("Format at most10000 records, citations or uncited IDs per document.");
      const index = readCache({ schema: CACHE_SCHEMA, records }).byId, diagnostics = [];
      for (const record of index.values()) {
        if (record.state !== "resolved") throw new TypeError(`Resolve or review source ${record.id} before CSL formatting.`);
        const fields = customFields.filter((key) => record[key] && (typeof record[key] !== "object" || record[key].length));
        if (fields.length) diagnostics.push({ code: "csl-record-override-not-applied", recordId: record.id, fields });
      }
      let totalItems = 0;
      const clusters = citations.map((cluster) => {
        if (!cluster || !Array.isArray(cluster.items) || !cluster.items.length || cluster.items.length > 1e3) throw new TypeError("Supply each citation with one to1000 items.");
        totalItems += cluster.items.length;
        if (totalItems > 1e4) throw new TypeError("Format at most10000 citation items per document.");
        if (Object.keys(cluster).some((key) => !["items", "note"].includes(key))) throw new TypeError("Use supported CSL citation-cluster fields.");
        if (cluster.note !== void 0 && (!Number.isSafeInteger(cluster.note) || cluster.note < 0)) throw new TypeError("Use a nonnegative integer note number.");
        const items = cluster.items.map((item) => citeOf(item, index));
        return { cites: items.map((item) => item.cite), items: items.map((item) => item.item), ...cluster.note !== void 0 && { note: cluster.note } };
      });
      for (const id of uncited) if (!index.has(id)) throw new TypeError(`Unknown uncited record ${String(id)}.`);
      const document = new Document(style, { locales, lang, limits, format: "runs", links: true });
      try {
        document.addReferences([...index.values()].map(toCSL));
        document.setUncited(uncited);
        for (const cluster of clusters) document.push({ cites: cluster.cites, ...cluster.note !== void 0 && { note: cluster.note } });
        document.update();
        const bibliography = [];
        for (const entry of document.bibliography()) {
          const rendered = output(entry.text);
          if (rendered.text.trim()) bibliography.push({ recordId: entry.id, ...rendered });
        }
        const present = new Set(bibliography.map((entry) => entry.recordId));
        const omittedRecordIds = [.../* @__PURE__ */ new Set([...clusters.flatMap((cluster) => cluster.items.map((item) => item.recordId)), ...uncited])].filter((id) => !present.has(id));
        const sourcePreviews = [.../* @__PURE__ */ new Set([...clusters.flatMap((cluster) => cluster.items.map((item) => item.recordId)), ...uncited])].map((recordId) => ({ recordId, ...output(document.render({ cites: [{ id: recordId }] })) }));
        return { sourcePreviews, schema: "citation-inator.csl-document.v1", citations: document.citations().map((value, i) => ({ items: clusters[i].items, ...output(value) })), bibliography, omittedRecordIds, diagnostics };
      } finally {
        document.dispose();
      }
    }
  });
}
export {
  createCSLFormatter
};
