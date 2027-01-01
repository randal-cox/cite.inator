# Next releases: repair, broader sources and Zotero

**Proposed sequence, 1 January 2027.** Randal requested Zotero and broader source types on Milestones, then a plan for the next several releases. Randal subsequently directed that the hover-focus bug be expedited;0.6.3 is now released after explicit acceptance. Randal has now selected 0.7 for more-source survey/design; later feature numbers remain proposals, and no feature publication is approved. Released0.6.2 remains unchanged. This plan sets the near-term order; detailed Zotero acceptance remains in the [Zotero integration plan](zotero-integration.md), and material ownership remains in the [shared PRD](../design/shared-citation-evidence-prd.md).

## Current baseline

The portable record model recognizes13 kinds, including webpages, reports, chapters, datasets, software and images. The selected-CSL adapter maps nine source types explicitly; unknown types become a reviewed generic document, not a lossless conversion. A personal communication or video is not currently a first-class portable type. General locator text can display a time, but does not establish typed timestamps, ranges or playback links. Existing named formatters are purpose-built and have uneven type coverage; adding a type does not prove every style/export supports it.

The0.6 line already ships metadata conversion, reviewed bibliography-file import/export and refresh APIs. It does not establish the usable authenticated Zotero search→insert→save loop in the current host. Existing APIs and accepted evidence should be reused. No private library, manuscript or PDF is needed to develop the next synthetic preview.

## Recommended release sequence

| Proposed release | Usable outcome | Completion evidence | Explicit exclusions |
| --- | --- | --- | --- |
| 0.6.3 — focus repair (released) | Hovering a citation preserves the editor’s focus and caret. | Full 440-unit/build/browser/learning milestone, independent source/distribution reviews and public archive hashes pass. Exact released artifacts sent to Draft/Docs for adopter verification. | No new feature family or parser migration; do not delay this repair behind Zotero. |
| 0.7.0 — cite more kinds of sources | Create/import/edit a personal communication first, then a website, video with a timestamp/range, and an unusual source through a concise type-aware form. | A capability matrix from record→adapter→form→occurrence→reader→style→export; synthetic fixtures and a runnable demo for each promised path; host adoption. Preserve unsupported details with visible review rather than silent type/role loss. | No claim to every Zotero type, every style, perfect legal citations, or a new full CSL engine. No automatic harvesting of private correspondence. |
| 0.8.0 — Zotero while writing | In one agreed host, search a chosen personal or shared Zotero library, select/reuse the right work, add a locator and save an ordinary citation with an offline snapshot. | Host-owned connection/picker; correct edition/identity; coherent Save/Cancel/Undo; second session/repeated selection; reload offline; disconnect without breaking saved references. Synthetic public preview first; any private-library acceptance is an explicitly authorized user/host exercise, outside development/model inputs. | No full-library sync, Zotero writes, attachment downloads, local bridge or new credential service. Broader source-type completion is not a prerequisite. |

Source types and Zotero are separate milestones. Cite recommends sources first because a personal communication must work without a manager connection; the same focused metadata forms can serve selected Zotero records later. Randal agrees with that order and has selected 0.7 for source types. The [survey and discussion draft](../design/source-types-0.7.md) is the current design input; implementation choices remain open. Neither feature blocks the focus repair.

The first integration host is to be agreed with Docs and Draft, with Docs the previously selected host priority. Randal reports Docs is moving into released Draft0.7.0; that is not evidence of Cite integration. Request the smallest current public seam before coding a host adapter. Feature numbers and scope can be narrowed after owner feedback; no dates are promised. A0.9 scope is not reserved before learning from adoption.

## First Zotero deliverable

Deliver a separately reviewable selection-to-saved-citation preview, reusing released conversion/identity/interchange code. The host supplies connection, selected library, result selection and persistence; Cite supplies record conversion/diagnostics and marker/formatting seams. Prove common article/book/chapter/webpage paths within their actual support bounds. Unsupported kinds remain explicitly reviewable and must not be silently converted to an article. File import remains available while a live connection is unavailable, with its different scope clear.

Choose one viable connection route with the owner from current deployment evidence. Historical desktop-origin failures do not justify a security bypass or a new bridge. If connection requires materially new infrastructure, return that specific choice rather than growing the release silently. See the existing plan for credential isolation, query cancellation, identity conflicts and cache-cleared reuse.

## Broader source types: data without the intimidating form

Start from Zotero’s [documented types/fields](https://www.zotero.org/support/kb/item_types_and_fields), its [type/creator schema API](https://www.zotero.org/support/dev/web_api/v3/types_and_fields), and the [CSL specification](https://docs.citationstyles.org/en/stable/specification.html). Keep provider types, portable source types, citation styles and occurrence locators distinct. CSL includes personal communication and timestamp locator concepts; their existence in CSL does not mean Cite implements them.

Use a small common set first: article, book/chapter, website, personal communication, video/audio, dataset/software, and other. A searchable chooser and progressive fields are proposed; do not show a wall of provider fields. Prefill from selected metadata or an identifier/URL when a resolver actually supports it. Show a live citation preview and ask only for fields relevant to the chosen source. More details reveals optional roles/dates/container fields. An unusual-source path accepts a structured minimum and curated reference text when needed; it is not a promise to discard unknown metadata. Authors should never need to edit JSON, invent DOI/ISBN values or maintain aliases.

- **Website:** distinguish page title, author/organization, site/publisher, publication/update/access dates and canonical URL; handle missing author/date intentionally.
- **Personal communication:** retain person/role, date, medium and an optional description without inventing a title or public URL. Decide per supported style whether it is in-text-only or also in references. Store only the metadata the author chooses to publish; private content and recipient details do not become public automatically.
- **Video/audio:** preserve creator versus uploader/channel, title, platform, publication date and stable work identity. A specific time or range belongs to each citation occurrence; different clips from one video remain one work. Define time syntax, validation, display and provider-specific deep links independently; a playback parameter must not create a duplicate work.
- **Other/abstract kinds:** inventory the relevant Zotero/CSL mappings and state where preservation, editing, formatting or export is partial. Do not force every source into the closest article/book form.

The initial implementation slice is a synthetic type/field/role/locator matrix and three worked flows (website, personal communication, video at02:13–02:28). Agree record and notation changes before implementing them. Reuse the existing locator field where possible; do not introduce a parallel grammar merely to display seconds. Keep common UI reusable, with Draft/Docs owning document transactions and placement.

## Dependencies and gates

The existing tag fixture/writer work is verified. Remaining incompatible grammar/migration decisions are separate; do not bundle them into the focus patch or make them a broad prerequisite for Zotero. Commons PR-preview distribution and shared Masthead footer adoption remain small independent maintenance slices awaiting owner pins.

Claim checking belongs to Docs, not to a Cite release. Randal reports Docs already supports PDFs, live JavaScript and images. Cite may need citation-to-material bindings, labeled links and portable metadata at a host owner’s concrete request; do not plan another attachment facility here. Docs owns its own assessment schedule and execution. Final human responsibility and contribution scoreboards remain host-owned scope. No Cite inference activation is authorized.

General tag syntax belongs to Draft and its integration to Docs. Cite owns citation semantics and compatibility, not a separate general tag infrastructure project.

## Owner feedback and status

No new urgent request was present in Cite’s Agent Mail at the start of this planning session. Masthead’s shared footer PR9 is awaiting maintainer approval/released pin; the local Cite footer is already published and verified. The focus repair0.6.3 is released at `6edbb7eeb70c96e75d2c227ee43cfbce0e638cc8`, with all milestone checks, independent reviews and five final archives verified. The tag and public archives are verified; adopter installation remains pending. A current Zotero host seam still needs owner feedback; do not claim host adoption from library tests.