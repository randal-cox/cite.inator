# Optional CSL formatter

This preview provides a separate document formatter and an optional compiler/inspector integration. The site selects it explicitly; the default compiler and reader do not load the engine. It formats a whole document together so year letters and bibliography order share one context. No complete citation-manual or host-adoption claim follows from the synthetic tests.

## Installation

For Node22+, install Cite's supplied preview package and the exact optional peer:

```sh
npm install citeprocx@0.6.0
```

```js
import {createCSLFormatter} from 'cite-inator/csl';
const formatter = await createCSLFormatter({
  styleXML,                 // independent CSL style chosen by the site
  localeXML: [englishXML]    // required locale files, provided by the site
});
const result = formatter.format({
  records: savedCache.records,
  citations: [
    {items: [{recordId: 'conversation'}]},
    {items: [{recordId: 'lecture', time: {startSeconds: 133, endSeconds: 148}}]}
  ]
});
```

The application supplies style and locale XML strings. The formatter never fetches them or follows a dependent style's parent link. Missing required locales and dependent styles fail explicitly. `lang` optionally selects the document language. `limits` passes the processor's documented input/render bounds through to parsing and document construction. Formatter calls are synchronous after initialization; each call disposes its processor document even on error. Host storage, network policy, consent and transactions remain outside this API.

## Browser and copied standalone use

Import `cite-inator/csl-browser` through a bundler, or copy `citation-csl.mjs`, `citeprocx.wasm` and `CSL_PROCESSOR_LICENSES.txt` together from `dist/` or the standalone folder. The default browser initialization fetches the adjacent WASM file. The optional `wasm` initialization input accepts a module, bytes, Response or URL; provide it explicitly if your bundler relocates the binary.

Serve the WASM with `application/wasm` when possible. Browser initialization requires the site's explicit `script-src 'wasm-unsafe-eval'` permission, plus appropriate script/fetch origin rules. It does not require JavaScript `'unsafe-eval'`. A strict-self policy rejects initialization; there is no automatic weaker-policy fallback. The existing reader, source dialog and default compiler stay separate from this bundle and keep their existing CSP requirements.

## Input and output

Each citation is `{items: [...], note?}`. Each item names `recordId` and optionally:

- `form`: `parenthetical` (default), `suppress-author`, or `author-only`.
- `locator` and optional `locatorKind`, using CSL locator names.
- `time`: a source time string such as `02:13–02:28`, or numeric `{startSeconds, endSeconds?}` for video/audio. Time and locator cannot both be supplied.
- `prefix` and `suffix`, passed to the processor as citation affixes.

`uncited` is an optional array of record IDs to include in the bibliography without fabricating citation occurrences. Unknown, duplicate, conflicting exact-identifier and unresolved records, empty clusters, unsupported input fields/forms and invalid ranges fail explicitly. Current bounds are10000 records, clusters, citation items and uncited IDs per document; each cluster may have up to1000 items, within the document item bound. Processor limits also apply. Caller input is not mutated.

The returned `citation-inator.csl-document.v1` result contains:

- `citations`: ordered `{items, text, runs}`. Items retain source IDs and normalized numeric time ranges; the processor owns the entire cluster's punctuation and disambiguation.
- `bibliography`: processor-ordered `{recordId, text, runs}` entries with nonempty text.
- `omittedRecordIds`: cited/listed IDs with no nonempty bibliography entry, including styles with no bibliography, for example a personal communication omitted by a style. Hosts must not create dangling endnote links for these IDs.
- `sourcePreviews`: one canonical `{recordId, text, runs}` citation per cited/listed source in the same disambiguation context, without occurrence-specific locators. These identify sources independently of any cluster sorting/collapse.
- `diagnostics`: custom Cite presentation fields that the standard formatter did not apply. CSL source metadata and title markup are projected through the existing `toCSL` conversion.

A run is `{text, looks, href?}`. `looks` preserves the processor's formatting/part flags; `href` is retained only for credential-free HTTPS destinations. `text` is plain text, not trusted HTML. Use text nodes or escape it. A host must render the formatting flags it supports or disclose unsupported layout; it must not blindly insert text as HTML. Full citation clusters do not carry reliable per-item substring boundaries. Do not split them by guessed punctuation to attach inspector links.

## Scope and licenses

Cite's adapter stays MIT. The exact engine is `citeprocx@0.6.0`, MIT OR Apache-2.0, with its included third-party notices preserved in the copied distribution. The Node peer is optional and is not installed merely to use Cite core. The browser engine is a separately imported bundle; no engine is added to the normal reader bundle.

No standard CSL style/locale data is bundled. Upstream's common style/locale files have separate CC BY-SA terms; hosts are responsible for the licenses of the XML they choose. The repository's tiny original synthetic style/locale are MIT tests, not substitutes for APA, Chicago or any publication manual. See the [bounded processor evaluation](https://github.com/randal-cox/cite.inator/blob/codex/more-sources-070/docs/design/processor-0.7.md) for exact upstream test revisions, measured size and remaining compatibility questions.

Pending: broader regression/distribution checks, adopter verification and final0.7 acceptance. Tags/dialogs continue to share the same source model; choosing the formatter is site configuration, not an author requirement to write JavaScript.

## Select it in the compiler

```js
import {compileCitations, planCitationOccurrences} from 'cite-inator';
const compiled = compileCitations(articleSource, savedCache, {formatter});
// compileHTML / compileMarkdown accept the same option.
```

Choose the XML in site configuration once; authors continue to enter source details and use ordinary tags/dialogs. Passing a formatter takes ownership of style/year/disambiguation: do not combine it with named `citationStyle`, cache-wide `suffixScope`, or legacy `reprintYear` overrides. This integrated path supports resolved records, in-text CSL styles and parenthetical/author-only/suppress-author forms. Narrative, suppress-year and custom labels fail explicitly here; existing non-CSL behavior is retained when no formatter is selected.

The compiler preserves exact whole-cluster text, rather than guessing per-source substring boundaries. Single-source citations open that source. Groups offer visibly named source inspection links beside the exact cluster, so style sorting/collapse does not imply a false correspondence with positional icons. Core and inspector retain italic/bold parts and safe links. Other run formatting flags fail explicitly. Bibliography-level spacing/indentation remains host styling; this integration claims text/basic-emphasis coverage, not complete publication typography for every CSL style.

Styles may omit personal communications or the entire bibliography. The compiler omits those rows and their fragment targets, while retaining source inspection and canonical source previews. Listed occurrence metadata only names actual rendered rows. A structured occurrence can consequently have `endnoteId:null`; `bindTrigger` accepts that intentional absence. Hosts must not manufacture `#null` links or endnote elements. Structured media occurrences carry numeric `time`, and compiled triggers expose the same data in `data-ci-time`; provider playback and URL rewriting remain host work.

The repository demo at `demos/sources/formatted.html` uses only the tiny original example style/locale, so its output demonstrates integration rather than APA/Chicago conformity. The separate raw API retains full runs and note-style support for hosts that render their own layouts.
