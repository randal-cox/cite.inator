# Standard formatter evaluation for 0.7

**Practical permissive engine found; optional adapter and supported compiler integration implemented.** Randal requires permissive software dependencies if a usable processor exists. The current best candidate is exact `citeprocx@0.6.0`, whose package includes MIT/Apache-2.0 licensing and third-party notices. The preview now includes it as an exact optional Node peer and development build dependency, with a separate browser bundle/WASM. No standard XML data is bundled and the normal compiler/reader do not import it. The source-authoring foundation is preserved at `0a9ff7ba47bbc67eef29dbd105605949635af272`; raw adapter preview1 is at `4e33c19cadf3f75f10565c455d6ddf113dd9edc8`. The [current milestone](../milestones/0.7.0.md) records the subsequent supported in-text/basic-emphasis compiler path and acceptance status.

## Bounded comparison

| Processor | Actual tested result | Distribution finding | Decision |
| --- | --- | --- | --- |
| citeproc-js 2.5.0 | Intended APA and Chicago examples | Actual source license offers CPAL-1.0 or AGPL-3.0-or-later | Excluded under Randal's software constraint |
| Citum 0.86.0 | Mapped APA communication works; Chicago communication empty; media timestamp/type output differs | MIT engine; tested WASM 5,376,536 bytes /1,748,209 gzip | Do not adopt for the current coverage claim |
| citeprocx 0.6.0 | Four synthetic CSL-JSON source cases render the intended APA/Chicago citations and bibliography | MIT OR Apache-2.0; tested WASM 1,940,883 bytes /718,492 gzip | Preferred candidate, subject to integration and broader regression checks |

`citeprocx` is early-version software, not a proven replacement for all current Cite outputs. Exact pinning and application regression tests are necessary. The four cases are titleless personal communication, webpage with organizational author, timed video, and book. There is no general CSL-conformance, complete citation-manual, minimum-browser or host-adoption claim.

## Actual browser evidence

Dedicated Playwright Chromium159.0.8154.6 successfully initializes the browser WASM module, parses the pinned standard styles/locale, formats communication and video range citations, returns structured text runs, and emits an empty bibliography text for the communication. All requests stay on the local probe server. The adapter must deliberately omit blank bibliography entries by ID; it must not zip a filtered list against input records or produce dangling endnote links.

A strict `script-src 'self'` page rejects WASM compilation. An otherwise equivalent page with explicit `'wasm-unsafe-eval'` succeeds. This is a new optional formatter's host requirement, not a reason to weaken the current reader/core CSP or existing publication gates. No `'unsafe-eval'` JavaScript permission is needed by this probe. Safari/VoiceOver and stricter institutional policies are not verified.

The processor returns a whole citation cluster and text runs; its public cite input has no per-item wrapping hook. Integrating exact cluster output while retaining source inspection is still a design/implementation task. Do not split formatted punctuation heuristically or claim the current compiler already uses the processor.

## Styles and locales are separate data

The tested APA and Chicago styles are exact upstream XML from `citation-style-language/styles` commit `aacbd108c10dcefc7a0bf8c3280fd26fcb472eff`. The English locale is from `citation-style-language/locales` commit `770274395f4f320ddd2e901a0e015b7892f0ebda`. Their standard data licenses are CC BY-SA3.0, separately from the engine's software license. The [official styles repository](https://github.com/citation-style-language/styles/blob/master/README.md) and [locale licensing instructions](https://github.com/citation-style-language/locales/blob/master/README.md#licensing) identify the terms and attribution requirements. No such XML/data is copied into this source tree or package.

The route that preserves the current permissive-only constraint is an optional engine/adapter receiving host-supplied style and locale data. The site chooses a style once; authors keep using simple source dialogs/tags. Do not turn this into author-facing license configuration or hand-maintain standards. Bundling the standard data would be a separate explicit distribution choice; do not infer an exception to Randal's constraint. Original minimal synthetic styles can test the adapter under MIT without claiming they implement APA or Chicago.

## Next concrete deliverable

The [optional adapter](../csl-formatter.md) is implemented and locally verified with caller-supplied XML, structured runs and explicit missing/unsupported-input handling. Keep it out of the default reader bundle, preserve synchronous compilation after optional asynchronous initialization, and test document-wide disambiguation rather than formatting each citation in isolation. The supported in-text compiler/inspector path is now implemented, with exact clusters and visibly named source controls. Final distribution/adopter/release acceptance remains separate. Draft's transaction and embed plans remain its own work; no player implementation is a prerequisite.

Raw synthetic scripts, outputs, browser probe, exact input hashes and source revisions are in parent `.inator/evidence/more-sources-070/processors/`. The downloaded dependencies/data remain temporary evaluation inputs; this report does not redistribute them. Node22.24.0/Chromium159 evidence is bounded to these probes and is reused until a relevant change requires another run.
