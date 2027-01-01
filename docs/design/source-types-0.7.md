# 0.7 — More sources: survey and discussion draft

Randal selected 0.7 as the more-sources milestone, separate from Zotero/shared-library connection. This deliverable is a survey and proposed design for discussion, not an implemented API or approved tag grammar. No new goal or scheduled loop is created; the old goal was deleted and its heartbeat remains paused.

## What the survey suggests

These are documentation/source-model findings, not a hands-on usability study of the products.

| System | Relevant finding | Proposed use in Cite |
| --- | --- | --- |
| [Zotero](https://www.zotero.org/support/kb/item_types_and_fields) and its [schema API](https://www.zotero.org/support/dev/web_api/v3/types_and_fields) | Broad types and distinct creator roles; fields differ by type. | Mapping inventory and interoperability target, with a smaller everyday chooser. Do not mirror its entire editing surface. |
| [CSL](https://docs.citationstyles.org/en/stable/specification.html) | Separates item types, roles and occurrence locators, including timestamps; personal communication is an explicit type. | Prefer established semantics and map human-friendly form labels to portable fields. Supporting a field is not proof of style conformance. |
| [BibLaTeX](https://ctan.org/pkg/biblatex) / [JabRef](https://devdocs.jabref.org/requirements/entry-editor.html) | Data-model validation and type-sensitive editing; JabRef documents optional fields behind add controls and Show more. | Drive form, validation and capability reporting from the same type description. Keep existing data visible even when optional. |
| [Pandoc](https://pandoc.org/MANUAL.html#citation-rendering) / [Quarto](https://quarto.org/docs/authoring/footnotes-and-citations) | Sources can be document metadata or external bibliography data, while citations refer to keys with locators. | Source declarations must remain portable; references to shared sources should stay short. Dialogs and text should describe the same information. |
| [Typst](https://typst.app/docs/reference/model/bibliography/) / [Hayagriva](https://github.com/typst/hayagriva/blob/main/docs/file-format.md) | Explicit containing works: article/journal, chapter/book, episode/show and other nested relationships. | Preserve creator/title distinctions for source versus container. Reuse existing container fields first; no arbitrary graph framework for 0.7. |
| [Citation File Format](https://citation-file-format.github.io/) | Software/dataset identity includes versioned citation metadata. | Treat a software release or dataset version as a source, not merely a website link. Existing Cite support is a foundation; CFF import is optional follow-up. |

[APA’s own guidance](https://apastyle.apa.org/style-grammar-guidelines/citations/personal-communications/) exposes an essential case: non-retrievable personal communications are cited in text, not the reference list. Research-participant interviews are a different use case. Thus type, retrievability, style and research context cannot be collapsed into a blanket “every cited record becomes an endnote.”

## Existing Cite foundation and actual gaps

Source inspection: `src/records.mjs`, `src/csl-json.mjs`, `src/author-fields.mjs`, `src/compiler.mjs`, and the current authoring/style guides.

- The normalized model recognizes 13 kinds, including webpage, dataset, software, chapter, report, thesis, legislation and artwork/image. The selected-CSL adapter explicitly maps nine types. Personal communication and video/audio are not first-class normalized kinds; unsupported selected-CSL kinds produce review diagnostics and a generic document fallback.
- Titleless records become unresolved. That is wrong for a complete personal communication with person/date/medium and no actual title. Source-specific completeness must replace title as a universal proxy. “Complete metadata” must not imply independent verification or retrievability.
- Current author fields supplement an existing work; they do not create one. There is no complete ordinary-author tag path for a new titleless communication or arbitrary webpage. A JavaScript/JSON record requirement would violate the authoring boundary.
- General `locator:` text exists. Typed time/ranges, validation and occurrence-specific playback destinations do not. Two cited times must not become two copies of a video.
- Editor/translator and some other role data exist, but there is no complete media/interview role path through import, editing, rendering and export. Date precision and publication/update/access dates need separate treatment. A resolver fetch timestamp is not evidence that an author accessed a webpage.
- Existing named formatters have uneven source coverage. The record model, input conversion, dialog, reader, chosen style and each export need separate support claims. Adding a dropdown choice is insufficient.

## Source families and proposed scope

| Family | Examples | 0.7 recommendation |
| --- | --- | --- |
| Personal communication | Conversation, email, letter, message; unpublished interview | First usable slice. No invented title, DOI or URL; person/date/medium, optional description, retrievability and appropriate style treatment. |
| Web publication | Page, blog/news article, forum/social post, wiki page | Complete the webpage path first. Preserve page versus site identity, organization versus person, known date precision, access/version details. More specialized kinds may have explicit partial coverage. |
| Recorded media | YouTube/video, podcast/audio, recorded lecture/interview | First-class video/audio metadata, creator/channel roles, parent show where relevant and occurrence time/range. A YouTube URL is a location for a video, not a special universal source type. |
| Research and technical outputs | Dataset/software version, thesis/report, preprint | Reuse existing kinds; expose useful forms and audit conversion/export. Do not require a DOI where none exists. |
| Containers and contributions | Chapter, dictionary entry, episode, conference contribution | Preserve contributor versus editor/host and contribution versus containing work. Start with supported container fields. |
| Visual, archival and specialist sources | Artwork/image/map, archive item, patent, statute/case, standard | Inventory and preserve honest partial support. Existing artwork support remains. Full legal/jurisdiction and archive rules are not silently added to 0.7. |
| Other source | Unusual source with curated reference wording | Escape hatch with a description, optional structured metadata and explicit formatting limitations. Never pretend it is a journal article. |

Recommended first acceptance: personal communication → webpage → video with time/range. Audio/podcast can share the media path; other existing kinds get a coverage audit rather than a promise of full style conformity. This scope is for discussion before implementation.

## Dialog proposal

Start with “Find or add a source”: paste an identifier/URL, search available references, or choose Add manually. The ordinary manual chooser presents Personal communication, Website, Video/audio, Article, Book/chapter, Dataset/software, and Other; a searchable More types reveals the larger vocabulary.

A communication form starts with person, date and medium. A webpage starts with URL, page title, person/organization, site and date. Video/audio starts with URL, title, creator/channel and date. Reveal optional fields when relevant, and always show optional fields already populated by import. No title field marked required for a conversation; no fabricated year for an unknown date. Keep person and organization names distinct and do not silently guess structured name parts.

Show the formatted citation and reference preview as the form changes. Preview may legitimately say there is no reference-list entry in the chosen style. Let the author specify a page/section/time for this use separately from editing the shared source. A repeated use can change its passage without modifying the work for everyone else.

Cite owns the portable source/type validation, formatting/notation seams and reusable form specification. Draft/Docs own dialog placement, document revision, source/record save transaction and Undo. A shared form renderer is an owner decision, not a second document store. Compiler operation remains offline; metadata lookup is an existing resolver/host integration, not a side effect of parsing tags.

## Tags and dialogs must meet

The following are **proposed sketches; they do not work in the current release**. Exact field names, structured names and cardinality remain open.

One option is to let a first citation declare a source as well as cite it:

```text
{cite example-conversation
  type:communication
  person:"Example, Mira"
  date:2027-01-01
  medium:conversation}
```

Later use stays short:

```text
{cite example-conversation}
```

A media sketch puts source fields and occurrence fields together in text, but separates them in the model:

```text
{cite example-talk
  type:video
  title:"A synthetic lecture"
  creator:"Example, Mira"
  url:"https://example.org/talk"
  date:2027-01-01
  time:"02:13–02:28"}

{cite example-talk time:"04:05"}
```

The full declaration must work in a stand-alone document with no pre-existing record cache. Dialogs generate stable local IDs; authors can supply readable keys when writing by hand, without maintaining identifier aliases. Imported/resolved work metadata normally lives in the saved reference snapshot rather than being repeated in every occurrence.

The alternative is an explicit separate source declaration plus ordinary cite markers. That keeps long metadata out of paragraphs and resembles document-level bibliographies, but introduces another authoring construct and potentially a reserved directive. I prefer supporting a full first-use form with a later extraction/refactoring convenience; it avoids making a separate database mandatory for a one-off conversation. We must settle this with Draft before grammar implementation.

Repeated same-key declarations must agree, with field-level conflict errors rather than last-one-wins changes. A structured dialog edit needs an explicit scope: this source throughout the document/project versus this occurrence’s locator. Old tags and no-op saves remain byte-preserving. Multiple creators, organization names and role labels need an agreed representation; the sketches do not settle them by inventing a delimiter convention.

For video links, maintain stable source identity separately from occurrence playback parameters. Only recognized provider rules should construct a time link; no blind query stripping from arbitrary URLs. The base bibliography destination remains the work. No embeds, media fetching, transcripts or attachment storage are required.

## The formatting decision

A type-aware record and dialog will not make every named formatter correct. My recommendation is a bounded comparison of the existing formatter against a real CSL processor using personal communication, a webpage and a timestamped video, plus unchanged book/article regression cases. [citeproc-js](https://citeproc-js.readthedocs.io/en/latest/running.html) accepts items and occurrence locators and maintains citation/disambiguation state; its integration would need to preserve Cite’s links, structured parts, offline bundles and inspector behavior.

This is a feasibility/design comparison, not an automatic engine replacement. Option A is extending current formatters for a declared type/style matrix, initially APA and Chicago author-date with explicit fallbacks elsewhere. Option B is an optional standard-processor seam, with measured dependency/size/behavior tradeoffs. Do not silently weaken existing formatting or make a new engine a prerequisite to the first usable personal communication. Storing metadata, generating a rendered bibliography and exporting reusable citation data are separate operations; a style’s omission from its rendered reference list need not erase the source record needed for in-text rendering.

## Concrete build list and acceptance

1. Type-specific completeness and portable types/roles/dates, with tested CSL input/output mappings and bounded diagnostics for unsupported data. Do not dump native Zotero objects into a second truth store.
2. One manual creation/editing path, available without Zotero/login/backend, producing portable source plus citation notation. Dialogue and tag round-trips must agree.
3. First personal-communication vertical slice: titleless synthetic example, in-text rendering, proper reference-list behavior, offline reload and name/date editing.
4. Webpage and media vertical slices, with timestamp/range per occurrence and stable work reuse. Validate ranges/precision without inventing unavailable metadata.
5. Explicit style/type/export matrix and a bounded processor comparison. Unsupported bibliographic details require preservation within an agreed model or visible loss/review diagnostics, not a lossless claim.
6. Runnable public examples and an owner-verified synthetic Draft/Docs save/cancel/undo integration. No private correspondence or manuscripts as development/model input.

No Zotero connection, attachment service, claim checking, general tag-language infrastructure, automatic source scraping or universal citation standard is assigned to this milestone.

## Questions for Randal

- Prefer full details in the first `{cite …}` or a separate source-definition construct? My vote: allow the first-use form, keep later mentions short.
- Is communication + webpage + timed video/audio the right complete first set, with the wider catalogue inventoried rather than all promised?
- Should we compare a CSL processor now, while keeping personal communication deliverable independent? My vote: yes, bounded comparison before multiplying handwritten rules.
