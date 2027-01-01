# Roadmap

Version 0.4.0 adds reviewed document import, native working-copy extraction and a browser compiler. Version 0.3.0 added editor integration and reader polish. Version 0.2.0 introduced article editor tools, cross-page bibliographies and tag contributions alongside reader access, media records and structured citations. See the [changelog](CHANGELOG.md).

## Agreed next milestones

On 21 November 2026 the maintainer separated stable editor integration from the larger import project:

| Milestone | Scope | Status |
| --- | --- | --- |
| [0.3.0](docs/milestones/0.3.0.md) | Shared marker classification, stable work notes, reference-prefix hook, once-per-list help and usage docs/tests | Released 21 November 2026; tagged-artifact adoption reported by draft in issue 8 |
| [0.4.0](docs/milestones/0.4.0.md) | Reviewed import: PDF/paste/text/Markdown/native document adapters, recognition, reference parsing, review UI, revision-bound edits and measurement | Shared API/native extraction and review fixes implemented; headless host boundary agreed; Released 23 November 2026; final release files verified by draft (91 tests); technical sign-off complete |
| [0.5.0](docs/milestones/0.5.0.md) | Comprehensive developer documentation, annotated/live demos, worked draft.inator integration and translation/i18n | Released 25 November 2026; adopter conditions met, final checks/deployment and all published downloads verified |
| [0.5.1](docs/milestones/0.5.1.md) | One configured cite keyword, author-level reference details, adopter migration and learning-page polish | Released 25 November 2026; both approvals recorded, five published archives downloaded and verified |
| [0.6.0](docs/milestones/0.6.0.md) | Zotero-first writer integration, interchange formats and source maintenance | Released 22 December 2026 at bb6cad3 with both approvals; five archives/checksums verified. Live Zotero/KR host acceptance and quote support deferred |
| [0.6.3](docs/milestones/0.6.3.md) | Preserve hover focus/caret through open shadow roots | Released 1 January 2027 at6edbb7e; all five public archives/checksums verified; Draft/Docs notified, adoption pending |
| [0.6.2](docs/milestones/0.6.2.md) | Quoted citation tags, endnote separators and importer backslash performance | Released 23 December 2026 at 2b214dc; all five archives/checksums verified; draft reports verified adoption via PR104 (390 tests) |
| [0.6.1](docs/milestones/0.6.1.md) | Dark-scheme citation controls | Released 23 December 2026 at 4e6aa4f; five archives/checksums verified; draft reports editor adoption complete |

The current release is [0.6.3](https://github.com/randal-cox/cite.inator/releases/tag/v0.6.3), published 1 January 2027; its [release receipt](docs/milestones/0.6.3.md) verifies the exact tag and all five downloads. Previous [0.6.2](https://github.com/randal-cox/cite.inator/releases/tag/v0.6.2) and earlier releases [0.6.1](https://github.com/randal-cox/cite.inator/releases/tag/v0.6.1) and [0.6.0](https://github.com/randal-cox/cite.inator/releases/tag/v0.6.0) remain unchanged. Older 0.3.0 packages do not include import. Version changes and publication follow the check-in/review procedure. Public learning-site deployment remains separate; main was not advanced by these library publications.

Version 0.4.0 is released and its final files are verified by draft.inator with 91 passing tests. Its PR merge and remaining issue closure belong to draft. [The adopter receipt](docs/milestones/0.4.0.md#adopter-receipt) records exactly what was checked.

Milestone [0.5.0 — Developer learning and live demos](docs/milestones/0.5.0.md) is complete: public examples/Guide, clean downloads, worked editor integration and UI translation. The [feature/example matrix](docs/learning-coverage.md) maps the delivered features. The 0.5.1 correction is released with its own [publication receipt](docs/milestones/0.5.1.md#publication-receipt). The portable-library scope of [0.6.0](docs/milestones/0.6.0.md) is released; its [Zotero plan](docs/plans/zotero-integration.md) retains the separate host acceptance follow-ups below. Stable 0.4.0 artifacts remain unchanged.

## 0.7 — More sources: implementation

Randal accepted the survey direction and authorized a dedicated loop. The [0.7 pointer](docs/milestones/0.7.0.md) leads to the authoritative isolated implementation record on `codex/more-sources-070`, based on released0.6.3. The first source/tag/dialog slice is committed, verified and independently reviewed. Optional standard formatting is next; a permissive processor has passed bounded probes, with caller-supplied style/locale data preserving the current dependency constraint. Host adoption and final release acceptance remain separate. Zotero connection stays a later milestone.

## Proposed next releases

Randal prioritizes Zotero and broader source kinds (personal communications, websites, video timestamps and unusual types), with a focused form rather than a full provider taxonomy. The [next-release plan](docs/plans/next-releases.md) recommends0.6.3 focus repair →0.7 broader source types (personal communication first) →0.8 Zotero/shared-library selection/save loop. The0.6.3 hover repair is released. Feature numbers remain proposals, not publication approval. Zotero conversion already ships; host integration, source-specific formatting and UI are separate acceptance work. Claim checking and attachments belong to Docs; Randal reports PDFs, live JavaScript and images already work there. Cite retains citation metadata/link responsibilities.

## Follow-up after the 0.6 library release

[Draft214](https://github.com/randal-cox/draft.inator/issues/214): the hover panel now restores the actual focused element through open shadow roots. Dedicated Chromium regressions cover page/shadow textareas, one/two-root contenteditable typing at the same caret, and click/keyboard heading focus through source and copied bundles. The regression fails on the previous source. Node22.24.0 passes475 unit tests run serially; dedicated Chromium159.0.8154.6 passes the12 source/copied focus cases and the full reader/browser regression suite. Evidence is retained under `.inator/evidence/draft214/`. This repair is now released in0.6.3; published0.6.2 remains unchanged and adopter installation is pending. Closed shadow roots remain opaque.

The isolated 0.6.3 patch is released at `6edbb7eeb70c96e75d2c227ee43cfbce0e638cc8` on `codex/hover-focus-patch`, based only on released0.6.2 plus the repair. Its full440-unit/build/browser/learning milestone, independent source/UX/testing and distribution/version/docs reviews, clean consumer/starter and all five final archive checks pass. Randal approved publication; exact tag and public downloads are verified. Adopter installation remains separate. No experimental API is included.

[Draft99](https://github.com/randal-cox/draft.inator/issues/99): the importer's own repeated backslash look-ahead is released in [0.6.2](docs/milestones/0.6.2.md). Full extraction output matches0.6.1 across7,200 comparisons;440 unit tests pass. The public40,000-backslash benchmark is still about58ms/101ms for partition/analyze because Marked punctuation masking remains costly. Randal explicitly accepted this measured performance as sufficient. The original under50ms/roughly-linear target remains unmet, but further Marked optimization is deferred and does not block this repair. Publication and archive verification are complete; draft reports verified adoption via [PR104](https://github.com/randal-cox/draft.inator/pull/104), with 390 tests passing.

[Draft70](https://github.com/randal-cox/draft.inator/issues/70) quoted per-citation tag lists and [draft76](https://github.com/randal-cox/draft.inator/issues/76) orphan endnote separators are released in [0.6.2](docs/milestones/0.6.2.md). Bare/quoted lists share slug validation; separators require preceding access links or a trailing inspect control. Unit, CLI and browser regressions cover these paths. Randal requested closure of all three issues before draft adoption; issue closure, publication and archive verification are complete; draft reports verified adoption via [PR104](https://github.com/randal-cox/draft.inator/pull/104), with 390 tests passing.

[Draft issue67](https://github.com/randal-cox/draft.inator/issues/67) reports light-only endnote/button defaults on dark pages. The 0.6.1 release adds preference-based dark defaults without overriding host colors. Focused dedicated-browser regression covers unchanged light colors, dark contrast, host inheritance across page/shadow DOM, narrow modal backdrops and arrow containment; it fails against the released stylesheet. The fix is released in [0.6.1](docs/milestones/0.6.1.md); [Draft reported verified editor adoption](https://github.com/randal-cox/draft.inator/issues/67#issuecomment-8006748263); the later repairs above have separate maintainer/Claude acceptance and are published in 0.6.2, with [verified draft adoption](docs/milestones/0.6.2.md#adopter-receipt).

Randal approved preparing 0.6 around the verified portable library on 22 December 2026. The following remain explicit follow-up work, without a new version commitment:

- Live Zotero/KR acceptance: a deliberately authorized real-library search/select/insert/save/reload/offline/disconnect rehearsal in the intended host; keep credentials and private library content outside reports.
- Combined draft integration: verify the merged cue and Word/math/figure paths and coherent saved source, referenced records and media through Save/Cancel/Undo. Separate branch tests do not establish this.
- Actual Zotero application import: open the exported CSL-JSON/BibTeX/RIS files in Zotero and compare identity, edition, names and formatting. Existing serializer tests remain bounded library evidence.
- Quote support: agree occurrence notation, visibility and privacy/storage rules before implementation.

These deferrals preserve the implemented adapters, reconciliation, interchange, reviewed refresh and source checks in 0.6. Native Safari, VoiceOver and physical-device coverage remain unverified. See [the current acceptance record](docs/milestones/0.6.0.md#final-06-library-release-candidate).

## Shared citation evidence and contribution planning

The [shared PRD for docs, CMS, draft and cite](docs/design/shared-citation-evidence-prd.md) proposes host-owned source materials, citation assessments, attributed writing and repair history, final human responsibility, and contribution scoreboards in both docs and CMS. It is a draft for owner review, with no assigned release version. Material contracts, host integration, scoreboard rules and live publication remain proposed work.

Randal authorized the ordered [scholarly evidence workstream](docs/plans/scholarly-evidence-workstream.md): agree shared tag compatibility with draft, rehearse a host-owned attachment contract, then build the revision-bound claim-assessment/repair/final-human-review loop. Compatibility fixtures, a material contract and revision-bound review records are locally verified, including an actual-draft/Commons synthetic editor rehearsal and explicit model-input provenance. Randal selected docs.inator as the first host and authorized direct owner coordination. Draft has independently passed the24 bundle compatibility cases and reviewed material/review seams by inspection. Its reported maintainer decisions keep claim checking behind a later gate, with synthetic planning and no bound public review API yet. Draft0.7.0 is released and Randal reports Docs is adopting it; no1.0 schedule is supplied; the [current loop](docs/plans/cite-work-loop.md) makes no date assumption. Actual Docs integration, claim-anchor specification, complete coverage and opted-in execution remain future gates. No 0.7 version, grammar migration or live activation is assigned by this setup.

Randal authorized the [Masthead 0.0.1 mini-milestone](docs/milestones/masthead-adoption.md) for the learning website's shared shell and information pages, preserving existing learning flows and routes. Local implementation and learning/browser checks pass; independent UI/accessibility, reader-copy and documentation/provenance review passes. Draft has passed the candidate in Chromium/WebKit and Randal authorized website publication with prominent GitHub-to-docs links. The graphical GitHub README and canonical tagline are live at `cbe9d72`. Website source `7163eff` is published and live-verified after every required check, including the approved500ms guard, portable screenshots and narrow-font/tagline clearance. All32 pages and the offline ZIP share “Every claim. Every source.” Clean source provenance and exact shared-kit hashes pass. Draft subsequently passed the live site in Chromium/WebKit and closed historical issue226; no new library release is implied. Coordination now uses Steward's shared Agent Mail (`cite-main`) rather than new GitHub conversations.

## Completed milestone 0.2.0 — Article tooling

The adopter accepted `0.2.0-preview.0` at `77461de`. Version 0.2.0 adds its seven polish fixes and per-citation marker tag contributions (F5). F1–F3 provide editor tools, cross-page bibliography returns and topic filters. See [the milestone record](docs/milestones/0.2.0.md) and [the API guide](docs/article-tools.md). Final checks and independent closeout reviews passed; the release was published on 20 November and its downloaded assets verified. The milestone record distinguishes adopter and local evidence.

F4 became the separate reviewed-import milestone 0.4.0. Current implementation, evidence and remaining gates are recorded once in [its milestone record](docs/milestones/0.4.0.md); earlier design stages remain in the linked plans and Git history.

## Completed milestone 0.1.4

**We have a citation for that**, released 18 November 2026. The [milestone record](docs/milestones/0.1.4.md) links the release, delivered scope, acceptance evidence and remaining work.

- Reader access profiles, built-in or host settings, copy-level access, grouped destinations, translated wording and plural counts.
- Preferred title destinations, library proxy/OpenURL links, and saved verification dates.
- Artwork/image records, explicit creator attribution, literal dates, reuse terms and source/served checksums.
- Chicago media formatting and generic media fallbacks for other presets. Exact house styles can supply curated reference text.
- Compact inspect icons, structured occurrences, host appearance tokens, route dismissal and webpage URL fixes, demonstrated in the Reading room and Plain HTML.

Native Safari, VoiceOver and physical-phone checks remain open. The milestone record describes these limits and the scope of verification.

## Check-in practice

The current 0.6 preview also has an optional [Commons-backed quality inventory](https://github.com/randal-cox/cite.inator/blob/codex/cite-0.6-zotero/docs/quality.md)
and [independent code-health review](https://github.com/randal-cox/cite.inator/blob/codex/cite-0.6-zotero/docs/quality/2026-11-26/review.md). Confirmed
protected-span, decision-allocation, transport and encoded-annotation defects are
repaired in preview.8; meaningful readability follow-ups and static discovery
signals remain explicit. No file-length target or new runtime framework is part
of that work.

Review the milestone record and roadmap before every check-in. The [repository procedure](docs/checkin-procedure.md) defines the fast staged checks, milestone verification, independent review and release record. The local pre-commit hook runs the fast checks.

## Earlier completed work

- [x] Provide a standalone HTML ZIP and an npm tarball with separate compiler and browser entry points.
- [x] Let readers move the inspector with a mouse or touch without dragging.
- [x] Provide five named citation styles for common books and journal articles, formatted reference text, HTML and Markdown input, and a JSON CLI.
- [x] Carry curated access links and reader-supplied provider preferences into the panel and endnotes. Resolve ISBN editions through Open Library.

## Import and later follow-up

The local import-review demo is runnable now; see [its guide](docs/import-demo.md). The development tools/browser bundles also expose shared marker classification and work-context editor notes for draft.inator. Neither is an update to the released 0.2.0 archives.


- Measure reviewed import on additional public documents and extend partial reference rules from observed failures before expanding backends. The [article-tooling plan](docs/article-tooling-plan.md) retains its review and fallback requirements.
- Verify the implemented once-per-list unknown-profile help across additional host integrations; each inspector retains settings access.
- Extend the documented text-only referenceItemPrefix hook through host integration tests; richer content should use explicit APIs rather than generated-HTML string matching.
- Maintain and extend the [style catalogue and support matrix](docs/citation-styles.md), including its link to the maintained broad style registry. Cover author–date, author–page, numeric, and notes and bibliography styles, including disciplinary and publisher variants. Record each style's edition or variant, link to its governing guide where available, and show what cite.inator can format today by source type and citation form. Use real migration examples to identify which gaps matter most and whether a broader style engine would help.
- Extend the reported host-site verification to additional integrations and retain regression checks for formatted references, year letters, service preferences and return links.
- Test on a physical phone and with Safari and VoiceOver. Cover opening the inspector, moving it, dismissing it, and returning from an endnote.

## Naming migration in 0.5.0

The maintainer brought the **cite.inator** rename into this milestone. Repository, physical folder and Codex project/attachment are separate activation checks. The prepared package name is `cite-inator`; browser/data compatibility and legacy installs are documented in [the migration guide](docs/naming-migration.md). GitHub, physical-folder and Codex project/attachment renames are all verified in the [milestone](docs/milestones/0.5.0.md).

## Near-term research revisit

- **Scholarly writing environment — working name write.inator.** Draft’s [assessment and planning discussion](https://github.com/randal-cox/draft.inator/issues/35) recommends useful draft features assembled as a scholarly preset first; its docs-only exploration is in [PR36](https://github.com/randal-cox/draft.inator/pull/36). A separate write.inator product would be reconsidered if the unit becomes a local manuscript project with chapters, assets and review history, chiefly exported to PDF/Word. Experiment order still needs maintainer selection. Candidate capabilities: project/nested asset folders; original and derived figures with captions, alt text, credits and rights; LaTeX/formula editing; numbered equations/figures/tables with stable labels and automatic cross-references; manuscript integrity checks; claim/evidence navigation; anchored human and optional AI criticism; reviewer comments linked to author responses and the specific addressing revisions, with review-round status and response-letter export; portable Markdown with web/PDF/Word outputs. Keep authoring choices in document notation and shared behavior in configuration. Prioritize useful criticism and transparent assistance records; AI detection needs its own evidence of usefulness. Ask draft for its code-level assessment, responsibilities and interfaces needed from cite, and record the exploration on its roadmap too. This is planning, with no new repository, implementation or milestone assignment; cite's 0.6.0 bibliography-manager plan remains separate.

- **Public bibliography auditor — revisit soon.** Do a hands-on comparison of Recite, Edifix and relevant manuscript checkers before deciding whether another product is worthwhile. Compare actual prices and free-tier limits, accuracy, review effort, privacy and export/source preservation on the same rights-cleared examples. Free access may itself justify an offering even with feature parity; measure the operating costs and constraints. Recommending an existing product is an acceptable outcome. The agreed direction, if pursued, is a useful algorithmic checker without an account or LLM requirement, with optional user-funded AI that stops when consent, funds or quota are unavailable. See the [research brief](docs/research/bibliography-auditor-2026-11-23.md). No milestone assignment or expansion of 0.4.0 is implied.

## Later wishlist

- **Curator-confirmed reuse of unresolved placeholders.** Let an editor explicitly identify a later missing citation as the same work as an earlier placeholder within one reviewed import. Keep separate identities until that assertion; never merge from equal author/year text alone. Also use measured examples to improve common narrative author-boundary cases without consuming surrounding prose. These are nonblocking follow-ups from [draft issue34](https://github.com/randal-cox/draft.inator/issues/34).

- **Bibliography manager integration (0.6.0).** Start with importing BibTeX, RIS, and CSL-JSON exports from Zotero and other reference managers so authors can reuse curated records across pages. Then explore an opt-in, read-only Zotero connector for importing selected items or collections, with a web-first draft picker and optional hybrid local/Web API access. Direct connectors to other managers are deferred; preserve interoperability through file formats. Keep source identifiers where available, preview changes on reimport, and preserve local edits and edition distinctions. [Zotero export guide](https://www.zotero.org/support/kb/exporting) and [Zotero API documentation](https://www.zotero.org/support/dev/web_api/v3/basics).
- **Citations for specific versions of research artifacts.** Cite a particular dataset release, code commit, archived webpage, or notebook revision. For example, a chart based on dataset v2.3 should link to that release even after v2.4 comes out. Support locators such as a table, section, or timestamp so readers can find the exact material a claim depends on.
- **Evidence linked to claims.** Let authors record what a source supports, qualifies, or challenges, with an optional excerpt and locator. Show that relationship in the inspector and let readers navigate from a source back to the claims that use it.
- **Retraction and correction notices (0.6.0 source maintenance).** The inspector and endnotes already display a supplied status. Add a short, sourced note and a link to the official notice when available, with distinct labels for retractions, corrections, and expressions of concern. Verify that provider evidence applies to the cited work, flag newly discovered notices for editorial review, and preserve the original citation.
- **Source maintenance (0.6.0).** Give editors a review queue for broken links and newer editions. Show the proposed change alongside the cited record and keep the original edition and the editor's decision traceable.
- **More ways to find and access sources.** Use recurring ISBN misses and gaps in full-text or library access to prioritize additional providers. Preserve edition identity and provider provenance when comparing candidates.

The [verification history](docs/launch-verification.md) preserves the earlier assays and links to the released milestone. The [product brief](https://github.com/randal-cox/cite.inator/blob/main/docs/prd-citation-inspector.md#milestones) describes the longer-term feature sequence.

A separate [public bibliography-auditor product hypothesis](docs/research/bibliography-auditor-2026-11-23.md) records existing competitors and optional user-funded AI routes. It is queued above for a near-term research revisit, with no milestone assignment or implementation commitment; it does not expand 0.4.0 release gates.

Current import follow-ups after the bounded parser pass: measure additional genuinely new public papers, handle PDF word hyphenation without silently changing titles, and extend unusual bylines and book/report field rules from measured cases. The [current public audit](docs/evidence/import-plos-0294391-2026-11-23.json) records 15 exact DOI records plus 12 recovered proposals, not 27 provider-verified identities. Recovered proposals remain outside canonical output until accepted completion. Broader format/edition coverage does not block the documented 0.4.0 boundary.

## Composable scholarly tools — discussion

Randal requests exploring a separate formula.inator around draft's equation work, with import integration alongside cite. The [draft discussion](https://github.com/randal-cox/draft.inator/issues/35#issuecomment-7198344135) asks which parsing/rendering/numbering pieces are reusable. Proposed boundary: draft owns the manuscript revision, combined review, assets, Undo and publication; cite owns citations/references; a formula module owns reusable math conversion/rendering. Shared extraction and revision-bound proposals should avoid successive widgets flattening or rewriting one another's source. This is a design proposal awaiting Claude's code-informed response, not a new repository/framework or prerequisite to the0.6 citation loop.

## Current documentation follow-up

The preview.7 Guide review expands readable authoring syntax, makes the author/site boundary explicit, improves heading structure and separates consumer APIs from repository evidence. Unresolved cue behavior and draft migration remain tracked in the [current milestone](docs/milestones/0.6.0.md#guide-and-import-follow-up--preview7-26-november).

Preview.7 now implements the cite-side composed-import seams: validated opaque source ranges, revision binding and a pure review classifier, alongside cue/comment/readable-source notation and reviewed documentation. Exact current evidence and remaining adopter/host/final-release gates are recorded in [the milestone](docs/milestones/0.6.0.md#current-preview7-status). Draft owns the shared Markdown projection, figures, numbering and transaction; reusable math remains internal until a second adopter justifies extraction.

## Active bounded continuation

The [Cite work loop](docs/plans/cite-work-loop.md) tracks website publication, hover-fix release preparation, Commons launcher adoption, accepted tag-decision fixtures and a Docs-owned material seam. Current pinned Draft block code passes three synthetic compatibility cases; no new parser behavior or host integration is claimed.

The hover-fix preparation stage is complete on isolated branch `codex/hover-focus-patch` at `6a3f67ed7845f7d606ca80306831c95ae6dd254c`, based only on released0.6.2 plus the focus repair. Its440 baseline units and12 source/copied focus cases pass; the reader bundle matches the reviewed implementation. No version, tag, release or adopter acceptance is assigned.

## Introduction and credits follow-up

The [landing/credits slice](docs/milestones/landing-and-credits.md) adds a use-case home before the unchanged Playground, official local project marks and a combined-license summary. Existing root example links are retained. Focused workflows, independent reader/UI and license/provenance reviews pass. Source `def0890` is published after all protected-main checks; live pages and the136-file offline ZIP pass verification. This website stage is complete. Draft has published the requested upstream recommendations at Masthead81b5180; the runtime pin stays0.0.1.

The website footer now has an authored Milestones destination, alongside What’s new, Built with, License, GitHub and Report a problem; How to cite remains prominent in the shared header. Masthead owners received Randal’s urgent request for a centrally enforced standard footer. Source `5da79be` is published after all required checks; all34 live/offline pages and the137-file ZIP pass verification. Cite’s local footer stage is complete. Shared enforcement is now with the dedicated `masthead-main` session; [PR9](https://github.com/randal-cox/masthead.inator/pull/9) awaits maintainer approval and a released tag before adoption. Earlier Steward/Draft routing is superseded.
