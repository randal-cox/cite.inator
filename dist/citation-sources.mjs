/*! cite-inator sources v0.7.0-preview.2 | MIT | See THIRD_PARTY_LICENSES.txt */

// src/source-types.mjs
var SOURCE_TYPE_IDS = Object.freeze(["article-journal", "book", "thesis", "article", "dataset", "software", "webpage", "report", "chapter", "legislation", "document", "artwork", "image", "personal_communication", "motion_picture", "song"]);
var aliases = Object.freeze({ communication: "personal_communication", video: "motion_picture", audio: "song", web: "webpage" });
function sourceType(value) {
  const type = aliases[value] || value;
  return SOURCE_TYPE_IDS.includes(type) ? type : null;
}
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
  return parts.map(({ text, emphasis }) => ({ text, ...emphasis && { emphasis } }));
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
function localRecordId(prefix, key) {
  let hash = 14695981039346656037n;
  for (const byte of new TextEncoder().encode(key)) hash = BigInt.asUintN(64, (hash ^ BigInt(byte)) * 1099511628211n);
  return `${prefix}-${hash.toString(16)}`;
}
var identifierKey = ({ scheme, value }) => `${scheme}:${value}`;
function canonicalIdentifierKey(identifier) {
  const { scheme, value } = identifier;
  if (scheme !== "isbn" || !validISBN10(value)) return identifierKey(identifier);
  const stem = "978" + value.slice(0, -1);
  return `isbn:${stem}${isbn13CheckDigit(stem)}`;
}
function dateParts(value) {
  if (!Array.isArray(value) || !value.length || value.length > 3 || !value.every(Number.isInteger)) return null;
  const [year, month = 1, day = 1] = value;
  if (year < 1e3 || year > 9999 || month < 1 || month > 12 || day < 1 || day > new Date(Date.UTC(year, month, 0)).getUTCDate()) return null;
  return [...value];
}
function stamp(value) {
  const date2 = cleanText(value);
  return date2 && Number.isFinite(Date.parse(date2)) ? new Date(date2).toISOString() : null;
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
  const textFields2 = ["containerTitle", "publisher", "volume", "issue", "pages", "articleNumber", "edition", "publisherPlace", "containerAbbreviation", "apaTitle", "original", "note", "citationText", "unresolvedText", "releaseVersion", "medium", "dimensions", "holdingInstitution", "accession", "platform", "rightsHolder", "creatorAttribution", "displayDate", "description"];
  return {
    id: input.id.trim(),
    type: kinds.has(input.type) ? input.type : "document",
    state: title || input.type === "personal_communication" && authors.length ? state : state === "partial" && citationParts.length ? "partial" : "unresolved",
    ...input.license && cleanText(input.license.name) && {
      license: { name: cleanText(input.license.name), url: httpsURL(input.license.url) }
    },
    ...Array.isArray(input.contributors) && {
      contributors: input.contributors.flatMap((person2) => {
        const name2 = cleanText(person2?.name), role = cleanText(person2?.role);
        return name2 && role ? [{ name: name2, role }] : [];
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
    ...Object.fromEntries(textFields2.map((field) => [field, cleanText(input[field])]))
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

// src/source-fields.mjs
var SOURCE_FIELDS = /* @__PURE__ */ new Set(["type", "person", "organization", "director", "director-literal", "title", "date", "url", "site", "platform", "description", "accessed", "updated", "medium"]);
var INLINE_SOURCE_FIELDS = new Set([...SOURCE_FIELDS].filter((field) => field !== "medium"));
var REPEATED_SOURCE_FIELDS = /* @__PURE__ */ new Set(["person", "organization", "director", "director-literal"]);
var textFields = { title: "title", site: "containerTitle", platform: "platform", description: "description", medium: "medium" };
function sourceDate(value) {
  if (typeof value !== "string" || !/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(value)) throw new TypeError("Use a source date as YYYY, YYYY-MM or YYYY-MM-DD.");
  const date2 = dateParts(value.split("-").map(Number));
  if (!date2) throw new TypeError("Use a real source date.");
  return date2;
}
function person(value) {
  if (typeof value !== "string" || !value.trim() || value.length > 1e3) throw new TypeError("Supply a name.");
  const parts = value.split(",").map((x) => x.trim());
  if (parts.length > 3 || !parts[0]) throw new TypeError("Use Family, Given for a person name.");
  return parts.length === 1 ? { literal: parts[0] } : { family: parts[0], ...parts[1] && { given: parts[1] }, ...parts[2] && { suffix: parts[2] } };
}
function sourceFieldValue(field, value) {
  if (!SOURCE_FIELDS.has(field) || typeof value !== "string" || !value.trim() || value.length > 8192) throw new TypeError("Supply a valid source field.");
  value = value.trim();
  if (field === "type") {
    const type = sourceType(value);
    if (!type) throw new TypeError("Choose a supported source type.");
    return type;
  }
  if (["date", "accessed", "updated"].includes(field)) return sourceDate(value);
  if (field === "url") {
    const url = httpsURL(value);
    if (!url) throw new TypeError("Use an HTTPS source URL.");
    return url;
  }
  if (["person", "director"].includes(field)) return person(value);
  if (["organization", "director-literal"].includes(field)) return { literal: value };
  return value;
}
function sourceRecordFields(fields) {
  const result = {};
  for (const [field, raw] of Object.entries(fields)) {
    const values = REPEATED_SOURCE_FIELDS.has(field) ? Array.isArray(raw) ? raw : [raw] : [raw];
    if (values.length > 100) throw new RangeError("Use at most 100 creators.");
    for (const rawValue of values) {
      const value = sourceFieldValue(field, rawValue);
      if (field === "type") result.type = value;
      else if (field === "date") result.issued = value;
      else if (["accessed", "updated"].includes(field)) result[field] = value;
      else if (field === "url") result.identifiers = [{ scheme: "url", value }];
      else if (["person", "organization"].includes(field)) (result.authors ||= []).push(value);
      else if (["director", "director-literal"].includes(field)) (result.directors ||= []).push(value);
      else result[textFields[field]] = value;
    }
  }
  return result;
}
function replacePrimaryURL(prior = [], replacement = []) {
  const first = prior.findIndex((id) => id.scheme === "url");
  return first < 0 ? [...prior, ...replacement] : prior.flatMap((id, index) => index === first ? replacement : [id]);
}
function createSourceRecord(fields, { recordId, base, authors, directors } = {}) {
  if (!fields || typeof fields !== "object" || Array.isArray(fields)) throw new TypeError("Supply source fields.");
  if (Object.keys(fields).some((field) => !SOURCE_FIELDS.has(field))) throw new TypeError("Use supported source fields.");
  const clears = Object.entries(fields).filter(([, value]) => value === "" || value === null).map(([field]) => field);
  const supplied = sourceRecordFields(Object.fromEntries(Object.entries(fields).filter(([field]) => !clears.includes(field)))), type = supplied.type || base?.type;
  if (!type) throw new TypeError("Choose a type for the new source.");
  const input = { ...base, ...supplied, type, state: "resolved", ...authors !== void 0 && { authors }, ...directors !== void 0 && { directors } };
  for (const field of clears) {
    if (field === "date") input.issued = null;
    else if (["accessed", "updated"].includes(field)) delete input[field];
    else if (textFields[field]) input[textFields[field]] = "";
    else if (field === "url") input.identifiers = replacePrimaryURL(base?.identifiers, []);
    else if (field === "type") throw new TypeError("Choose a source type.");
  }
  if (type === "personal_communication") {
    if (!input.authors?.length) throw new TypeError("Name the person or organization for this communication.");
  } else if (!input.title?.trim()) throw new TypeError("Give this source a title.");
  if (supplied.identifiers) input.identifiers = replacePrimaryURL(base?.identifiers, supplied.identifiers);
  if (type === "webpage" && input.platform && !input.containerTitle) input.containerTitle = input.platform;
  const identity2 = normalizeRecord({ ...input, id: "source-pending" });
  delete identity2.id;
  delete identity2.provenance;
  input.id = recordId || base?.id || localRecordId("source", JSON.stringify(identity2));
  const id = normalizeIdentifier("local:" + input.id);
  if (!id) throw new TypeError("Use a stable local source ID.");
  const record = normalizeRecord(input);
  if (record.state === "unresolved") throw new TypeError("Complete the source details.");
  return record;
}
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

// src/author-fields.mjs
var authorFields = /* @__PURE__ */ new Set(["original-year", "edition-year", "reference", "attribution", "display-date", "medium", "dimensions", "institution", "accession", "rights", "photographer", "uploader", "pdf", "read-url", "access", "checked"]);
function validAuthorField(field, value) {
  if (!value.trim()) return false;
  if (field.endsWith("-year")) return /^[1-9][0-9]{3}$/.test(value);
  if (["pdf", "read-url"].includes(field)) return Boolean(httpsURL(value));
  if (field === "access") return ["open", "subscription", "purchase", "loan", "unknown"].includes(value);
  if (field === "checked") return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  return true;
}

// src/option-policy.mjs
var policy = (action, category) => Object.freeze({ action, category });
var CITATION_OPTION_POLICIES = Object.freeze(Object.fromEntries([
  ["form", policy("retain", "presentation")],
  ["isolated", policy("retain", "presentation")],
  ["cue", policy("recompute", "editor")],
  ["comment", policy("review", "source")],
  ["unresolved", policy("replace-fallback", "source")],
  ...[.../* @__PURE__ */ new Set(["locator", "time", "label", "prefix", "tags", ...authorFields, ...INLINE_SOURCE_FIELDS])].map((name2) => [name2, policy("review", "source")])
]));

// src/notation-options.mjs
function optionSpans(source) {
  const spans = [];
  let start = 0, quoted2 = false;
  for (let i = 0; i < source.length; i++) {
    if (source[i] === "\\") {
      i++;
      continue;
    }
    if (source[i] === '"') {
      quoted2 = !quoted2;
      continue;
    }
    if (quoted2) continue;
    if (source[i] === "|") {
      spans.push({ start, end: i });
      start = i + 1;
    } else if (/[ \t\r\n]/.test(source[i])) {
      const following = /^[ \t\r\n]+(?=[a-z0-9][a-z0-9-]*:|isolated(?:[ \t\r\n|]|$))/.exec(source.slice(i));
      if (following && source.slice(start, i).trim() && !source.slice(start, i).trimEnd().endsWith(";")) {
        spans.push({ start, end: i });
        start = i + following[0].length;
        i = start - 1;
      }
    }
  }
  spans.push({ start, end: source.length });
  return spans;
}
var optionParts = (source) => optionSpans(source).map(({ start, end }) => source.slice(start, end).trim());
function stripSourceComments(source, { fields = ["comment"] } = {}) {
  const edits = [];
  let quoted2 = false, seen = /* @__PURE__ */ new Set(), valid = true;
  for (let i = 0; i < source.length; i++) {
    if (source[i] === "\\") {
      i++;
      continue;
    }
    if (source[i] === '"') {
      quoted2 = !quoted2;
      continue;
    }
    if (quoted2) continue;
    if (source[i] === ";") {
      seen.clear();
      continue;
    }
    const field = fields.find((name2) => source.startsWith(name2 + ":", i));
    if (!field || i > 0 && !/[\s|;{]/u.test(source[i - 1])) continue;
    if (seen.has(field)) valid = false;
    seen.add(field);
    let value = i + field.length + 1;
    while (/\s/u.test(source[value] || "") && value < source.length) value++;
    let end = value;
    if (source[value] === '"') {
      end = value + 1;
      for (; end < source.length; end++) {
        if (source[end] === "\\") {
          end++;
          continue;
        }
        if (source[end] === '"') {
          end++;
          break;
        }
      }
      if (end > source.length || source[end - 1] !== '"') {
        valid = false;
        end = source.length;
      }
    } else {
      valid = false;
      end = source.length;
    }
    let start = i, prior = i;
    while (prior > 0 && /\s/u.test(source[prior - 1])) prior--;
    if (source[prior - 1] === "|") start = prior - 1;
    else {
      let next = end;
      while (next < source.length && /\s/u.test(source[next])) next++;
      if (source[next] === "|") end = next + 1;
    }
    edits.push({ start, end });
    i = end - 1;
  }
  let text = "", cursor = 0;
  for (const edit of edits) {
    text += source.slice(cursor, Math.max(cursor, edit.start));
    cursor = Math.max(cursor, edit.end);
  }
  text += source.slice(cursor);
  return { text, valid, hasComments: edits.length > 0, ranges: edits.map(({ start, end }) => ({ start, end })) };
}

// src/i18n.mjs
var en = {
  "access.links": "Source links",
  "access.action.pdf": "Download PDF",
  "access.action.publisher": "Read online",
  "access.action.repository": "Open repository",
  "access.action.preprint": "Open preprint",
  "access.action.library": "Find at {service}",
  "access.action.full-text": "Read full text at {service}",
  "access.version": "{label} ({version})",
  "access.free": "Read free",
  "access.selected": "Through your services",
  "access.other": "Other places to look",
  "access.more": { one: "More options ({count})", other: "More options ({count})" },
  "access.help.unknown": "Reading services",
  "access.help.none": "Reading services",
  "access.help.match": "Reading services",
  "access.settings": "Where you can read",
  "access.services": "Services you can use",
  "access.preferred": "Open titles in",
  "access.noPreference": "No preference",
  "access.library": "Through my library",
  "access.library.kind": "Library access type",
  "access.library.none": "No library configured",
  "access.library.proxy": "Proxy prefix",
  "access.library.openurl": "OpenURL resolver",
  "access.library.address": "Library address",
  "access.library.help": "Use the HTTPS address supplied by your library. It is used only when you open a library link.",
  "access.privacy": "Saved in this browser for this site. Services may have the work. Availability varies by title.",
  "access.save": "Save",
  "access.clear": "Clear settings",
  "access.cancel": "Cancel",
  "access.at": "at {service}",
  "access.checked": "Checked {date}",
  "access.stale": "May have moved",
  "access.destination": "Open at {service}",
  "access.invalid": "Check your library address and preferred service.",
  "access.kind.free": "Open copies",
  "access.kind.publisher": "Publishers",
  "access.kind.subscription": "Subscriptions",
  "access.kind.library": "Libraries",
  "access.kind.lending": "Lending",
  "access.kind.accessibility": "Accessible editions",
  "access.kind.discovery": "Discovery"
};
var es = {
  "access.links": "Enlaces a fuentes",
  "access.save": "Guardar",
  "access.cancel": "Cancelar",
  "access.clear": "Borrar preferencias",
  "access.settings": "D\xF3nde puedes leer",
  "access.free": "Leer gratis",
  "access.selected": "A trav\xE9s de tus servicios",
  "access.other": "Otros lugares donde buscar",
  "access.more": { one: "M\xE1s opciones ({count})", other: "M\xE1s opciones ({count})" },
  "access.services": "Servicios disponibles",
  "access.preferred": "Abrir t\xEDtulos en",
  "access.noPreference": "Sin preferencia",
  "access.library": "A trav\xE9s de mi biblioteca",
  "access.library.kind": "Tipo de acceso a la biblioteca",
  "access.library.none": "Sin biblioteca configurada",
  "access.library.proxy": "Prefijo del proxy",
  "access.library.openurl": "Servidor OpenURL",
  "access.library.address": "Direcci\xF3n de la biblioteca",
  "access.library.help": "Usa la direcci\xF3n HTTPS de tu biblioteca. Solo se utiliza al abrir un enlace de biblioteca.",
  "access.privacy": "Se guarda en este navegador para este sitio. La disponibilidad depende del t\xEDtulo.",
  "access.help.unknown": "Servicios de lectura",
  "access.help.none": "Servicios de lectura",
  "access.help.match": "Servicios de lectura",
  "access.at": "en {service}",
  "access.checked": "Comprobado el {date}",
  "access.stale": "Puede haber cambiado de direcci\xF3n",
  "access.destination": "Abrir en {service}",
  "access.invalid": "Revisa la direcci\xF3n de tu biblioteca y el servicio preferido.",
  "access.action.pdf": "Descargar PDF",
  "access.action.publisher": "Leer en l\xEDnea",
  "access.action.repository": "Abrir repositorio",
  "access.action.preprint": "Abrir prepublicaci\xF3n",
  "access.action.library": "Buscar en {service}",
  "access.action.full-text": "Leer texto completo en {service}",
  "access.kind.free": "Copias abiertas",
  "access.kind.publisher": "Editoriales",
  "access.kind.subscription": "Suscripciones",
  "access.kind.library": "Bibliotecas",
  "access.kind.lending": "Pr\xE9stamos",
  "access.kind.accessibility": "Ediciones accesibles",
  "access.kind.discovery": "Descubrimiento"
};
Object.assign(en, {
  "ui.dismiss": "Dismiss",
  "ui.panelOptions": "Panel options",
  "ui.move": "Move panel",
  "ui.moveLabel": "Move citation panel",
  "ui.moveInstructions": "Click or tap where the panel\u2019s top-left corner should go.",
  "ui.cancelMove": "Cancel move",
  "ui.unresolved": "Unresolved citation",
  "ui.unresolvedBadge": "Unresolved",
  "ui.listedSite": "Listed on this site",
  "ui.citedSite": "Cited on this site",
  "ui.listedAuthors": "Show listed authors",
  "ui.formatted": "Show formatted citation",
  "ui.abstractExcerpt": "Abstract excerpt",
  "ui.abstract": "Abstract",
  "ui.pubmed": "Open PubMed",
  "ui.pmc": "Open PubMed Central",
  "ui.status": "Open status record",
  "ui.endnote": "Go to endnote",
  "ui.copyCitation": "Copy citation",
  "ui.report": "Report metadata",
  "ui.copied": "Copied.",
  "ui.clipboard": "Clipboard unavailable. Select the citation text to copy it.",
  "ui.inspect": "Inspect",
  "ui.endnotes": "Endnotes",
  "ui.readingList": "Reading list",
  "ui.inspectSources": "Inspect sources",
  "ui.noBibliography": "No bibliography entries.",
  "ui.noTags": "No references match the selected tags.",
  "ui.filterLegend": "Show references with any selected tag",
  "ui.listedIn": "Listed in",
  "ui.citedIn": "Cited in",
  "ui.evidence": "Citation evidence",
  "ui.credit": "Citation credit",
  "ui.sourceMetadata": "Source metadata",
  "ui.softwareLicense": "The software uses the MIT license. Cited material retains its own terms.",
  "ui.citeSoftware": "How to cite this software",
  "ui.repository": "GitHub repository",
  "ui.software": "cite.inator \xB7 Portable Citation Inspector",
  "ui.lookupISBN": "Look up ISBN",
  "ui.openSource": "Open source",
  "ui.inspectCitation": "Inspect citation: {label}",
  "ui.inspectReference": "Inspect reference: {title}",
  "ui.copy": "Copy {label}",
  "ui.openIdentifier": "Open {scheme}",
  "ui.return": "Return to \u201C{context}\u201D (occurrence {letter})",
  "ui.authors": {
    "one": "Show all {count} author",
    "other": "Show all {count} authors"
  },
  "ui.shown": {
    "one": "{count} reference shown out of {total}",
    "other": "{count} references shown out of {total}"
  }
});
Object.assign(es, {
  "ui.dismiss": "Cerrar",
  "ui.panelOptions": "Opciones del panel",
  "ui.move": "Mover panel",
  "ui.moveLabel": "Mover panel de cita",
  "ui.moveInstructions": "Haz clic o toca donde deba ir la esquina superior izquierda del panel.",
  "ui.cancelMove": "Cancelar movimiento",
  "ui.unresolved": "Cita sin resolver",
  "ui.unresolvedBadge": "Sin resolver",
  "ui.listedSite": "Incluido en este sitio",
  "ui.citedSite": "Citado en este sitio",
  "ui.listedAuthors": "Mostrar autores indicados",
  "ui.formatted": "Mostrar cita formateada",
  "ui.abstractExcerpt": "Extracto del resumen",
  "ui.abstract": "Resumen",
  "ui.pubmed": "Abrir PubMed",
  "ui.pmc": "Abrir PubMed Central",
  "ui.status": "Abrir registro de estado",
  "ui.endnote": "Ir a la nota",
  "ui.copyCitation": "Copiar cita",
  "ui.report": "Informar sobre metadatos",
  "ui.copied": "Copiado.",
  "ui.clipboard": "Portapapeles no disponible. Selecciona la cita para copiarla.",
  "ui.inspect": "Consultar",
  "ui.endnotes": "Notas finales",
  "ui.readingList": "Lista de lecturas",
  "ui.inspectSources": "Consultar fuentes",
  "ui.noBibliography": "No hay entradas bibliogr\xE1ficas.",
  "ui.noTags": "Ninguna referencia coincide con las etiquetas seleccionadas.",
  "ui.filterLegend": "Mostrar referencias con alguna etiqueta seleccionada",
  "ui.listedIn": "Incluido en",
  "ui.citedIn": "Citado en",
  "ui.evidence": "Evidencia de la cita",
  "ui.credit": "Cr\xE9ditos de la cita",
  "ui.sourceMetadata": "Metadatos de la fuente",
  "ui.softwareLicense": "El software usa la licencia MIT. El material citado conserva sus propias condiciones.",
  "ui.citeSoftware": "C\xF3mo citar este software",
  "ui.repository": "Repositorio de GitHub",
  "ui.software": "cite.inator \xB7 Inspector port\xE1til de citas",
  "ui.lookupISBN": "Buscar ISBN",
  "ui.openSource": "Abrir fuente",
  "ui.inspectCitation": "Consultar cita: {label}",
  "ui.inspectReference": "Consultar referencia: {title}",
  "ui.copy": "Copiar {label}",
  "ui.openIdentifier": "Abrir {scheme}",
  "ui.return": "Volver a \xAB{context}\xBB (menci\xF3n {letter})",
  "ui.authors": {
    "one": "Mostrar el autor",
    "other": "Mostrar los {count} autores"
  },
  "ui.shown": {
    "one": "{count} referencia mostrada de {total}",
    "other": "{count} referencias mostradas de {total}"
  }
});
Object.assign(en, { "ui.returnListing": "Return to listing in {label}{context} (entry {letter})", "ui.returnSite": "Return to {label}{context} (occurrence {letter})" });
Object.assign(es, { "ui.returnListing": "Volver a la lista en {label}{context} (entrada {letter})", "ui.returnSite": "Volver a {label}{context} (menci\xF3n {letter})" });
for (const catalogue of [en, es]) for (const key of ["access.more", "ui.authors", "ui.shown"]) for (const category of Object.keys(catalogue[key] || {})) catalogue[key][category] = catalogue[key][category].replaceAll("{count}", "{countLabel}");
var freezeCatalog = (catalog) => Object.freeze(Object.fromEntries(Object.entries(catalog).map(([key, value]) => [key, typeof value === "object" ? Object.freeze({ ...value }) : value])));
var citationLocales = Object.freeze({ en: freezeCatalog(en), es: freezeCatalog(es) });

// src/compiler.mjs
var forms = /* @__PURE__ */ new Set(["parenthetical", "narrative", "author-only", "suppress-author", "suppress-year"]);
var parentheticalForms = /* @__PURE__ */ new Set(["parenthetical", "suppress-author", "suppress-year"]);
var annotationNames = { evidence: "Citation evidence", credit: "Citation credit" };
var split = (value, separator) => {
  const parts = [""];
  for (const [token] of value.matchAll(/\\.|"[^"\\]*(?:\\.[^"\\]*)*"|./gsu)) {
    if (token === separator) parts.push("");
    else parts[parts.length - 1] += token;
  }
  return parts.map((part) => part.trim());
};
var unescape = (value) => value.replace(/\\([\\{};|"])/g, "$1");
function parseItem(text) {
  const [key, ...options] = optionParts(text);
  const identifier = normalizeIdentifier(unescape(key));
  if (!identifier) return null;
  let form = "parenthetical";
  let label = "";
  let hint = "";
  let editorNote;
  let unresolvedText;
  let markerTags;
  const affixes = {};
  const authored = {};
  const sourceFields = {}, sourceCreatorOrder = [];
  let sourceTime;
  let formSpecified = false;
  let isolated = false;
  for (const option of options) {
    if (option === "isolated") {
      if (isolated) return null;
      isolated = true;
    } else if (option.startsWith("form:")) {
      const requested = option.slice(5).trim();
      if (formSpecified || !forms.has(requested)) return null;
      form = requested;
      formSpecified = true;
    } else if (option.startsWith("label:")) {
      const match = /^label:\s*"((?:\\.|[^"\\])+)"$/.exec(option);
      if (label || !match) return null;
      label = unescape(match[1]).trim();
      if (!label) return null;
    } else if (option.startsWith("unresolved:")) {
      const match = /^unresolved:\s*"((?:\\.|[^"\\])+)"$/.exec(option);
      if (unresolvedText !== void 0 || !match) return null;
      unresolvedText = unescape(match[1]);
      if (!unresolvedText.trim()) return null;
    } else if (option.startsWith("cue:")) {
      const match = /^cue:\s*"((?:\\.|[^"\\])*)"$/.exec(option);
      if (editorNote !== void 0 || !match) return null;
      editorNote = unescape(match[1]);
    } else if (option.startsWith("note:")) return null;
    else if (option.startsWith("tags:")) {
      const raw = option.slice(5).trim();
      const quoted2 = /^"((?:\\.|[^"\\])*)"$/.exec(raw);
      const tags = unescape(quoted2 ? quoted2[1] : raw).split(",").map((tag) => tag.trim());
      if (markerTags !== void 0 || !tags.every((tag) => /^[a-z0-9][a-z0-9-]{0,63}$/.test(tag))) return null;
      markerTags = [...new Set(tags)];
    } else if (/^(prefix|locator):/.test(option)) {
      const colon = option.indexOf(":");
      const field = option.slice(0, colon);
      const raw = option.slice(colon + 1).trim();
      const quoted2 = /^"((?:\\.|[^"\\])+)"$/.exec(raw);
      if (!raw || Object.hasOwn(affixes, field) || raw.startsWith('"') && !quoted2) return null;
      affixes[field] = unescape(quoted2 ? quoted2[1] : raw).trim();
      if (!affixes[field]) return null;
    } else if (option.startsWith("time:")) {
      const raw = option.slice(5).trim(), quoted2 = /^"((?:\\.|[^"\\])*)"$/.exec(raw);
      if (sourceTime || raw.startsWith('"') && !quoted2) return null;
      try {
        sourceTime = parseSourceTime(unescape(quoted2 ? quoted2[1] : raw));
      } catch {
        return null;
      }
    } else if (INLINE_SOURCE_FIELDS.has(option.slice(0, option.indexOf(":")))) {
      const colon = option.indexOf(":"), field = option.slice(0, colon), raw = option.slice(colon + 1).trim(), quoted2 = /^"((?:\\.|[^"\\])*)"$/.exec(raw);
      if (raw.startsWith('"') && !quoted2 || !REPEATED_SOURCE_FIELDS.has(field) && Object.hasOwn(sourceFields, field)) return null;
      const value = unescape(quoted2 ? quoted2[1] : raw);
      try {
        sourceFieldValue(field, value);
      } catch {
        return null;
      }
      if (REPEATED_SOURCE_FIELDS.has(field)) (sourceFields[field] ||= []).push(value);
      else sourceFields[field] = value;
      if (["person", "organization"].includes(field)) sourceCreatorOrder.push({ field, value });
    } else if (authorFields.has(option.slice(0, option.indexOf(":")))) {
      const colon = option.indexOf(":"), field = option.slice(0, colon), raw = option.slice(colon + 1).trim();
      const quoted2 = /^"((?:\\.|[^"\\])*)"$/.exec(raw);
      if (Object.hasOwn(authored, field) || raw.startsWith('"') && !quoted2) return null;
      const value = unescape(quoted2 ? quoted2[1] : raw);
      if (!validAuthorField(field, value)) return null;
      authored[field] = value;
    } else if (option && !hint) hint = unescape(option);
    else return null;
  }
  if (sourceTime && affixes.locator) return null;
  return { identifier, form, label, hint, ...sourceTime && { time: sourceTime, locator: sourceTime.label, locatorKind: "timestamp" }, ...Object.keys(sourceFields).length && { sourceFields, sourceCreatorOrder }, ...unresolvedText !== void 0 && { unresolvedText }, ...Object.keys(authored).length && { authorFields: authored }, ...editorNote !== void 0 && { editorNote }, ...markerTags !== void 0 && { markerTags }, ...isolated && { isolated }, ...affixes };
}
function validateKeyword(citationKeyword) {
  if (typeof citationKeyword !== "string" || !/^[a-z][a-z0-9-]{0,31}$/.test(citationKeyword)) {
    throw new TypeError("Use a lowercase citation keyword.");
  }
}
function parseEndnotes(body, raw) {
  const [, ...options] = optionParts(body);
  const token = { type: "endnotes", raw };
  for (const option of options) {
    if (option === "scope:since-last" && !token.scoped) token.scoped = true;
    else if (option === "heading:none" && token.heading === void 0) token.heading = null;
    else {
      const heading = /^heading:\s*"((?:\\.|[^"\\])+)"$/.exec(option);
      const level = /^level:\s*([1-6])$/.exec(option);
      if (heading && heading[1].trim() && token.heading === void 0) token.heading = unescape(heading[1]).trim();
      else if (level && token.level === void 0) token.level = Number(level[1]);
      else return { type: "text", text: raw, malformed: true };
    }
  }
  return token;
}
function* directiveMatches(source, citationKeyword) {
  validateKeyword(citationKeyword);
  for (let i = 0; i < source.length; i++) {
    if (source[i] === "\\" && /[\\{}]/u.test(source[i + 1] || "")) {
      yield Object.assign([source.slice(i, i + 2)], { index: i });
      i++;
      continue;
    }
    if (source[i] !== "{") continue;
    let keywordStart = i + 1;
    while (/\s/u.test(source[keywordStart] || "")) keywordStart++;
    if (!source.startsWith(citationKeyword, keywordStart)) continue;
    const prefix = keywordStart + citationKeyword.length;
    if (prefix < source.length && !/[\s}]/u.test(source[prefix])) continue;
    let quoted2 = false, end = source.length, complete = false;
    for (let j = prefix; j < source.length; j++) {
      if (source[j] === "\\") {
        j++;
        continue;
      }
      if (source[j] === '"') quoted2 = !quoted2;
      else if (!quoted2 && source[j] === "}") {
        end = j + 1;
        complete = true;
        break;
      }
    }
    yield Object.assign([source.slice(i, end), citationKeyword, source.slice(prefix, complete ? end - 1 : end)], { index: i, incomplete: !complete });
    i = end - 1;
  }
}
function malformedSpans(source, citationKeyword) {
  const starts = new RegExp(`\\{\\s*${citationKeyword}(?=[\\s}]|$)`, "g"), spans = [];
  for (const match of source.matchAll(starts)) {
    if (spans.length && match.index < spans.at(-1).end) continue;
    let end = source.length, quoted2 = false;
    for (let i = match.index + 1; i < source.length; i++) {
      if (source[i] === "\\") {
        i++;
        continue;
      }
      if (source[i] === '"') quoted2 = !quoted2;
      if (!quoted2 && source[i] === "}") {
        end = i + 1;
        break;
      }
    }
    spans.push({ start: match.index, end, raw: source.slice(match.index, end) });
  }
  return spans;
}
function scanCitationMarkers(source, { citationKeyword = "cite", firstOnly = false } = {}) {
  if (typeof source !== "string") throw new TypeError("Supply source text.");
  const markers = [];
  function* matches() {
    yield* directiveMatches(source, citationKeyword);
    yield { index: source.length, 0: "" };
  }
  let cursor = 0;
  for (const match of matches()) {
    for (const span of malformedSpans(source.slice(cursor, match.index), citationKeyword)) markers.push({ ...span, start: cursor + span.start, end: cursor + span.end, token: { type: "text", text: span.raw, raw: span.raw, malformed: true, incomplete: true } });
    if (match[0].startsWith("{")) markers.push({ start: match.index, end: match.index + match[0].length, raw: match[0], token: parseDirectives(match[0], { citationKeyword })[0] });
    cursor = match.index + match[0].length;
    if (firstOnly && markers.length) break;
  }
  return markers;
}
function formatRecordId(id, { citationKeyword = "cite", identifierForm = "minimal" } = {}) {
  validateKeyword(citationKeyword);
  if (!["minimal", "explicit"].includes(identifierForm)) throw new TypeError("Use minimal or explicit identifierForm.");
  const identifier = typeof id === "string" && normalizeIdentifier("local:" + id);
  if (identifier?.scheme !== "local" || identifier.value !== id) throw new TypeError("Supply a valid local record ID.");
  const escaped = id.replace(/[\\"{};|]/g, (character) => "\\" + character);
  const token = scanCitationMarkers(`{${citationKeyword} ${escaped}}`, { citationKeyword })[0]?.token;
  const unambiguous = token?.type === "citation" && token.items.length === 1 && token.items[0].identifier.scheme === "local" && token.items[0].identifier.value === id;
  const reserved = ["endnote", "list", "nocite", "tags", ...Object.keys(annotationNames)].includes(id);
  return identifierForm === "minimal" && unambiguous && !reserved ? escaped : "local:" + escaped;
}
function parseDirectives(source, { citationKeyword = "cite" } = {}) {
  validateKeyword(citationKeyword);
  const tokens = [];
  const appendText = (value) => {
    let at = 0;
    for (const span of malformedSpans(value, citationKeyword)) {
      if (span.start > at) tokens.push({ type: "text", text: value.slice(at, span.start) });
      tokens.push({ type: "text", text: span.raw, raw: span.raw, malformed: true, incomplete: true });
      at = span.end;
    }
    if (at < value.length) tokens.push({ type: "text", text: value.slice(at) });
  };
  let cursor = 0;
  for (const match of directiveMatches(source, citationKeyword)) {
    if (match.index > cursor) appendText(source.slice(cursor, match.index));
    const raw = match[0];
    cursor = match.index + raw.length;
    const commentResult = stripSourceComments(match[2] || "");
    const bodyText = commentResult.text;
    if (raw.startsWith("{") && (match.incomplete || !commentResult.valid)) tokens.push({ type: "text", text: raw, malformed: true, ...match.incomplete && { incomplete: true } });
    else if (raw.startsWith("\\")) tokens.push({ type: "text", text: raw.slice(1) });
    else if (match[1] === citationKeyword && /^endnote(?:\s+(?=[a-z][a-z0-9-]*:)|\s*\||$)/.test(bodyText.trim())) {
      tokens.push(parseEndnotes(bodyText, raw));
    } else if (/^tags\s/.test(bodyText.trim()) && normalizeIdentifier(unescape(optionParts(bodyText.trim().slice(5))[0]))) {
      const [key, ...values] = optionParts(bodyText.trim().slice(5));
      const identifier = normalizeIdentifier(unescape(key));
      const definitions = values.map((value) => {
        const field = /^([a-z0-9][a-z0-9-]{0,63}):\s*"((?:\\.|[^"\\])+)"$/.exec(value);
        return field && { id: field[1], label: unescape(field[2]).trim() };
      });
      if (identifier && definitions.length && definitions.every((value) => value?.label) && new Set(definitions.map((value) => value.id)).size === definitions.length) tokens.push({ type: "tags", items: [{ identifier }], definitions, raw });
      else tokens.push({ type: "text", text: raw, malformed: true });
    } else if (match[1] === citationKeyword && /^(?:list|nocite)\s/.test(bodyText.trim())) {
      const [, type, body] = /^(list|nocite)\s+([\s\S]+)$/.exec(bodyText.trim()) || [];
      const [keys, ...options] = optionParts(body || "");
      const listOptions = {};
      let valid = true;
      for (const option of options) {
        const match2 = /^(sort|tags|tag-mode|filters):(.+)$/.exec(option);
        if (!match2 || Object.hasOwn(listOptions, match2[1])) {
          valid = false;
          break;
        }
        listOptions[match2[1]] = match2[2];
      }
      if (listOptions.filters && !["true", "false"].includes(listOptions.filters) || listOptions.sort && !["author", "year"].includes(listOptions.sort) || listOptions["tag-mode"] && !["any", "all"].includes(listOptions["tag-mode"]) || listOptions.tags && !listOptions.tags.split(",").every((tag) => /^[a-z0-9][a-z0-9-]{0,63}$/.test(tag))) valid = false;
      const identifiers = split(keys, ";").map((key) => normalizeIdentifier(unescape(key)));
      if (identifiers.every(Boolean) && valid && (type === "list" || !options.length)) {
        tokens.push({
          type,
          items: identifiers.map((identifier) => ({ identifier })),
          sort: listOptions.sort,
          ...listOptions.filters && { filters: listOptions.filters === "true" },
          ...listOptions.tags && { tags: listOptions.tags.split(",") },
          ...listOptions["tag-mode"] && { tagMode: listOptions["tag-mode"] },
          raw
        });
      } else tokens.push({ type: "text", text: raw, malformed: true });
    } else if (match[1] === citationKeyword && Object.hasOwn(annotationNames, bodyText.trim())) {
      tokens.push({ type: "annotation", name: bodyText.trim(), raw });
    } else {
      const items = split(bodyText, ";").map(parseItem);
      if (items.every(Boolean) && (items.length === 1 || items.every((item) => parentheticalForms.has(item.form)) || items.every((item) => item.form === "narrative"))) {
        tokens.push({ type: "citation", items, raw });
      } else tokens.push({ type: "text", text: raw, malformed: true });
    }
  }
  if (cursor < source.length) appendText(source.slice(cursor));
  return tokens;
}

// src/source-authoring.mjs
var SOURCE_NAME_FIELDS = Object.freeze(["person", "organization", "director", "director-literal"]);
var aliases2 = { personal_communication: "communication", motion_picture: "video", song: "audio" };
var escape = (value) => String(value).replace(/[\\"{};|]/g, (c) => "\\" + c);
var quoted = (name2, value) => `${name2}:"${escape(value)}"`;
var name = (person2) => person2.literal || person2.family + (person2.given || person2.suffix ? ", " + (person2.given || "") : "") + (person2.suffix ? ", " + person2.suffix : "");
var hasValue = (value) => value !== void 0 && value !== null && value !== "" && (!Array.isArray(value) || value.length > 0);
var identity = (record) => {
  const { id, provenance, ...fields } = normalizeRecord(record);
  return JSON.stringify(fields);
};
function inlineUnsupported(message) {
  const error = new TypeError(message);
  error.code = "SOURCE_INLINE_UNREPRESENTABLE";
  throw error;
}
function checkInlineRecord(record) {
  if (!["personal_communication", "webpage", "motion_picture", "song"].includes(record.type)) inlineUnsupported("Keep this source type in its saved reference record.");
  const supported = /* @__PURE__ */ new Set(["id", "type", "state", "title", "authors", "directors", "identifiers", "issued", "containerTitle", "platform", "medium", "description", "accessed", "updated", "provenance", "retrievedAt"]);
  for (const [field, value] of Object.entries(record)) if (!supported.has(field) && hasValue(value)) inlineUnsupported(`Keep ${field} in the saved source record.`);
  if (record.identifiers.length > 1 || record.identifiers.some((id) => id.scheme !== "url")) inlineUnsupported("Keep all identifiers in the saved source record.");
  for (const person2 of [...record.authors, ...record.directors || []]) if (person2.id || person2.short) inlineUnsupported("Keep creator identity and display details in the saved source record.");
  for (const person2 of [...record.authors, ...record.directors || []]) if (!person2.literal && [person2.family, person2.given, person2.suffix].some((value) => value?.includes(","))) inlineUnsupported("Keep this structured name in the saved source record.");
}
var date = (parts) => parts?.map((part, index) => index ? String(part).padStart(2, "0") : String(part)).join("-");
function writeSourceCitation(input, { includeSource = true, time, citationKeyword = "cite" } = {}) {
  const record = normalizeRecord(input), fields = [];
  if (record.state === "unresolved") throw new TypeError("Complete this source before inserting it.");
  const id = formatRecordId(record.id, { citationKeyword });
  if (includeSource) {
    checkInlineRecord(record);
    fields.push("type:" + (aliases2[record.type] || record.type));
    if (record.title) fields.push(quoted("title", record.title));
    for (const person2 of record.authors) fields.push(quoted(person2.literal ? "organization" : "person", name(person2)));
    for (const person2 of record.directors || []) fields.push(quoted(person2.literal ? "director-literal" : "director", name(person2)));
    if (record.issued) fields.push("date:" + date(record.issued));
    if (record.containerTitle) fields.push(quoted("site", record.containerTitle));
    if (record.platform) fields.push(quoted("platform", record.platform));
    if (record.medium) fields.push(quoted("medium", record.medium));
    if (record.description) fields.push(quoted("description", record.description));
    const url = record.identifiers.find((id2) => id2.scheme === "url")?.value;
    if (url) fields.push(quoted("url", url));
    for (const field of ["accessed", "updated"]) if (record[field]) fields.push(field + ":" + date(record[field]));
  }
  if (time !== void 0) {
    if (!["motion_picture", "song"].includes(record.type)) throw new TypeError("A media time needs a video or audio source.");
    fields.push(quoted("time", parseSourceTime(time).label));
  }
  return `{${citationKeyword} ${id}${fields.length ? " " + fields.join(" ") : ""}}`;
}
function prepareSourceCitation(fields, cache, { recordId, time, citationKeyword = "cite", includeSource = "auto", authors, directors } = {}) {
  const index = readCache(cache), base = recordId ? index.byId.get(recordId) : void 0;
  let record = createSourceRecord(fields, { recordId, base, authors, directors });
  const existing = index.byId.get(record.id);
  if (!recordId && existing) {
    if (identity(existing) !== identity(record)) throw new TypeError("A source ID already exists. Select that source or allocate another ID.");
    record = existing;
  }
  index.byId.set(record.id, record);
  const next = { schema: cache.schema, records: [...index.byId.values()] };
  readCache(next);
  let source, diagnostics = [];
  try {
    source = writeSourceCitation(record, { time, citationKeyword, includeSource: includeSource !== false });
  } catch (error) {
    if (includeSource !== "auto" || error.code !== "SOURCE_INLINE_UNREPRESENTABLE") throw error;
    source = writeSourceCitation(record, { time, citationKeyword, includeSource: false });
    diagnostics = [{ code: "source-reference-snapshot-required", recordId: record.id }];
  }
  return { record, cache: next, source, diagnostics };
}

// src/source-dialog.mjs
function createSourceDialog(container, { cache, record, onSave, formatPreview, citationKeyword = "cite", time } = {}) {
  if (!container?.ownerDocument || typeof onSave !== "function") throw new TypeError("Supply a container and a source-save callback.");
  if (record && !SOURCE_FORM_TYPES.some((t) => t.recordType === record.type)) throw new TypeError("This source type is not available in this form.");
  const sourceIndex = readCache(cache || { schema: "citation-inator.cache.v1", records: [] });
  if (record) {
    const selected = normalizeRecord(record), current = sourceIndex.byId.get(selected.id);
    if (current && JSON.stringify(current) !== JSON.stringify(selected)) throw new TypeError("The source changed. Reopen it before editing.");
    sourceIndex.byId.set(selected.id, selected);
  }
  const sourceCache = { schema: "citation-inator.cache.v1", records: [...sourceIndex.byId.values()] };
  const hadTitle = Boolean(record?.title), hadURL = Boolean(record?.identifiers?.some((id) => id.scheme === "url"));
  const document = container.ownerDocument, dialog = document.createElement("dialog");
  dialog.className = "ci-source-dialog";
  const node = (tag, text, className) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (className) el.className = className;
    return el;
  };
  const heading = node("h2", record ? "Edit source" : "Add a source");
  heading.id = "ci-source-title-" + Math.random().toString(36).slice(2);
  dialog.setAttribute("aria-labelledby", heading.id);
  const form = node("form"), layout = node("div", null, "ci-source-layout"), fields = node("div", null, "ci-source-fields"), preview = node("aside", null, "ci-source-preview");
  const sourcePreview = node("p"), tagPreview = node("pre"), error = node("p", null, "ci-source-error");
  error.setAttribute("role", "alert");
  error.hidden = true;
  const controls = {};
  function field(name2, label, { type: type2 = "text", options, placeholder } = {}) {
    const wrap = node("label", label), input = document.createElement(options ? "select" : "input");
    input.name = name2;
    input.setAttribute("aria-label", label);
    if (options) for (const [value, text] of options) {
      const item = node("option", text);
      item.value = value;
      input.append(item);
    }
    else input.type = type2;
    if (placeholder) input.placeholder = placeholder;
    wrap.append(input);
    fields.append(wrap);
    controls[name2] = { wrap, input };
    return input;
  }
  const type = field("type", "Source type", { options: SOURCE_FORM_TYPES.map((t) => [t.id, t.label]) });
  const creators = node("fieldset"), creatorLegend = node("legend", "Creators"), creatorRows = node("div"), addCreator = node("button", "Add creator");
  addCreator.type = "button";
  creators.append(creatorLegend, creatorRows, addCreator);
  fields.append(creators);
  const rows = [];
  function creatorRow(person2 = {}, role = "person") {
    const row = node("div", null, "ci-source-creator"), roleLabel = node("label", "Role"), roleInput = document.createElement("select");
    for (const [value, text] of [["person", "Creator"], ["director", "Director"]]) {
      const option = node("option", text);
      option.value = value;
      roleInput.append(option);
    }
    roleInput.value = role;
    roleInput.setAttribute("aria-label", "Role");
    roleLabel.append(roleInput);
    const kindLabel = node("label", "Name type"), kind = document.createElement("select");
    for (const [value, text] of [["person", "Person"], ["organization", "Organization"]]) {
      const option = node("option", text);
      option.value = value;
      kind.append(option);
    }
    kind.value = person2.literal ? "organization" : "person";
    kind.setAttribute("aria-label", "Name type");
    kindLabel.append(kind);
    const input = (label, value = "") => {
      const wrap = node("label", label), el = document.createElement("input");
      el.value = value;
      wrap.append(el);
      return { wrap, input: el };
    };
    const given = input("Given name", person2.given || ""), family = input("Family name", person2.family || ""), organization = input("Organization name", person2.literal || ""), suffix = input("Suffix", person2.suffix || "");
    const nameDetails = node("details"), nameSummary = node("summary", "More name details");
    nameDetails.open = Boolean(person2.suffix);
    nameDetails.append(nameSummary, suffix.wrap);
    const remove = node("button", "Remove creator");
    remove.type = "button";
    row.append(roleLabel, kindLabel, given.wrap, family.wrap, organization.wrap, nameDetails, remove);
    creatorRows.append(row);
    const model = { row, roleInput, kind, given, family, organization, suffix, nameDetails, original: { ...person2 } };
    rows.push(model);
    remove.addEventListener("click", () => {
      rows.splice(rows.indexOf(model), 1);
      row.remove();
      previewSource();
    });
    return model;
  }
  addCreator.addEventListener("click", () => {
    creatorRow();
    previewSource();
    rows.at(-1).kind.focus();
  });
  const title = field("title", "Title"), date2 = field("date", "Date", { placeholder: "YYYY-MM-DD" });
  const medium = field("medium", "Medium", { options: [["conversation", "Conversation"], ["email", "Email"], ["letter", "Letter"], ["message", "Message"], ["interview", "Interview"], ["other", "Other"]] });
  const url = field("url", "URL", { type: "url" }), site = field("site", "Website name"), platform = field("platform", "Platform");
  const accessed = field("accessed", "Accessed", { placeholder: "YYYY-MM-DD" }), passage = field("time", "Time or range", { placeholder: "02:13\u201302:28" });
  const more = node("details"), moreTitle = node("summary", "More details"), descriptionLabel = node("label", "Description"), description = document.createElement("textarea");
  description.name = "description";
  descriptionLabel.append(description);
  more.append(moreTitle, descriptionLabel);
  fields.append(more);
  const previewHeading = node("h3", "Preview"), notation = node("details"), notationTitle = node("summary", "Citation tag");
  notation.append(notationTitle, tagPreview);
  preview.append(previewHeading, sourcePreview, notation);
  layout.append(fields, preview);
  const actions = node("div", null, "ci-source-actions"), cancel = node("button", "Cancel"), save = node("button", record ? "Save source" : "Insert citation");
  cancel.type = "button";
  save.type = "submit";
  actions.append(cancel, save);
  form.append(heading, layout, error, actions);
  dialog.append(form);
  container.append(dialog);
  let saving = false, closed = false, previousFocus;
  const alias = { personal_communication: "communication", motion_picture: "video", song: "audio" };
  type.value = alias[record?.type] || record?.type || "communication";
  if (!type.value) type.value = "communication";
  for (const author of record?.authors || []) creatorRow(author);
  for (const director of record?.directors || []) creatorRow(director, "director");
  if (!rows.length) creatorRow();
  const dateText = (value) => value?.map((n, i) => i ? String(n).padStart(2, "0") : String(n)).join("-") || "";
  title.value = record?.title || "";
  date2.value = dateText(record?.issued);
  url.value = record?.identifiers?.find((id) => id.scheme === "url")?.value || "";
  site.value = record?.containerTitle || "";
  platform.value = record?.platform || "";
  accessed.value = dateText(record?.accessed);
  description.value = record?.description || "";
  passage.value = time || "";
  if (record?.medium) {
    if (![...medium.options].some((o) => o.value === record.medium)) {
      const option = node("option", record.medium);
      option.value = record.medium;
      medium.append(option);
    }
    medium.value = record.medium;
  }
  function visible(name2, show) {
    const { wrap, input } = controls[name2];
    wrap.hidden = !show;
    input.disabled = !show;
  }
  function updateFields() {
    const communication = type.value === "communication", media = ["video", "audio"].includes(type.value);
    for (const row of rows) {
      const person2 = row.kind.value === "person";
      row.given.wrap.hidden = !person2;
      row.given.input.disabled = !person2;
      row.family.wrap.hidden = !person2;
      row.family.input.disabled = !person2;
      row.organization.wrap.hidden = person2;
      row.organization.input.disabled = person2;
      row.nameDetails.hidden = !person2;
      row.suffix.input.disabled = !person2;
      row.roleInput.closest("label").hidden = !media && row.roleInput.value !== "director";
    }
    visible("title", !communication || hadTitle);
    visible("medium", communication);
    visible("url", !communication || hadURL);
    visible("site", type.value === "webpage");
    visible("platform", media);
    visible("accessed", type.value === "webpage");
    visible("time", media);
    title.required = !communication;
  }
  function staged() {
    const values = { type: type.value };
    const authors = [], directors = [];
    for (const row of rows) {
      let person2;
      if (row.kind.value === "organization") {
        if (row.organization.input.value.trim()) person2 = { ...row.original.literal ? row.original : {}, literal: row.organization.input.value.trim() };
      } else if (row.family.input.value.trim()) {
        person2 = { ...!row.original.literal ? row.original : {}, family: row.family.input.value.trim() };
        for (const field2 of ["given", "suffix"]) {
          const value = row[field2].input.value.trim();
          if (value) person2[field2] = value;
          else delete person2[field2];
        }
      } else if (row.given.input.value.trim()) throw new TypeError("Add a family name, or choose Organization.");
      if (person2) (row.roleInput.value === "director" ? directors : authors).push(person2);
    }
    if (type.value === "communication" && !authors.length) throw new TypeError("Name the person for this communication.");
    for (const name2 of ["title", "date", "medium", "url", "site", "platform", "accessed"]) {
      const input = controls[name2].input;
      if (!input.disabled) values[name2] = input.value.trim();
    }
    values.description = description.value.trim();
    return prepareSourceCitation(values, sourceCache, { recordId: record?.id, authors, directors, time: !passage.disabled && passage.value.trim() ? passage.value.trim() : void 0, citationKeyword });
  }
  function previewSource() {
    updateFields();
    error.hidden = true;
    try {
      const next = staged();
      tagPreview.textContent = next.source;
      sourcePreview.textContent = formatPreview ? formatPreview(next) : next.record.title || next.record.authors.map((p) => p.literal || [p.given, p.family].filter(Boolean).join(" ")).join(", ");
    } catch {
      sourcePreview.textContent = "";
      tagPreview.textContent = "";
    }
  }
  function close() {
    if (saving) return;
    closed = true;
    dialog.close();
    previousFocus?.focus?.();
  }
  dialog.addEventListener("close", () => {
    closed = true;
    previousFocus?.focus?.();
  });
  cancel.addEventListener("click", close);
  dialog.addEventListener("cancel", (event) => {
    if (saving) event.preventDefault();
  });
  form.addEventListener("input", previewSource);
  form.addEventListener("change", previewSource);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (saving) return;
    const disabled = /* @__PURE__ */ new Map();
    try {
      const next = staged();
      for (const input of form.querySelectorAll("input,select,textarea,button")) {
        disabled.set(input, input.disabled);
        input.disabled = true;
      }
      saving = true;
      save.disabled = true;
      cancel.disabled = true;
      save.textContent = "Saving\u2026";
      error.hidden = true;
      await onSave(next);
      saving = false;
      close();
    } catch (failure) {
      saving = false;
      error.textContent = failure?.message || "Could not save this source. Try again.";
      error.hidden = false;
    } finally {
      for (const [input, prior] of disabled) input.disabled = prior;
      save.disabled = false;
      cancel.disabled = false;
      save.textContent = record ? "Save source" : "Insert citation";
    }
  });
  previewSource();
  return { element: dialog, open() {
    if (closed) throw new Error("Create a new source dialog after closing it.");
    previousFocus = document.activeElement;
    while (previousFocus?.shadowRoot?.activeElement) previousFocus = previousFocus.shadowRoot.activeElement;
    dialog.showModal();
    type.focus();
  }, close, destroy() {
    if (saving) throw new Error("Wait for the source save to finish.");
    dialog.remove();
  }, get pending() {
    return saving;
  } };
}
export {
  SOURCE_FORM_TYPES,
  SOURCE_NAME_FIELDS,
  createSourceDialog,
  createSourceRecord,
  parseSourceTime,
  prepareSourceCitation,
  sourceDate,
  writeSourceCitation
};
