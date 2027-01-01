# Mini-milestone — Masthead 0.0.1 adoption

**Published and live-verified. Cite’s implementation/publication stage is closed; Draft’s final live adopter check also passes.** No new Cite library version is assigned; released 0.6.2 remains immutable.

## Delivered

- Vendored unmodified Masthead `v0.0.1`, commit `fb9d3bbade6ab958b7d42176b84a8d471e733784`, under `learn/vendor/masthead-inator/`, retaining MIT license and per-file hashes. This supersedes0.0.0’s shell-only offer. No kit edits.
- Workspaces use `masthead()`/`footer()`, `masthead.css` and `kit.js`; information pages use the shared `shell()`/page functions. Cite’s configuration remains in `learn/site.config.mjs`, with its existing logo as local mark/favicon.
- Primary navigation: Playground, Import, Guide, About, How to cite. Footer: Built with, License, GitHub and version. All32 HTML routes retain one shared header/footer and a skip-target main; existing routes/redirects and inert import configuration remain under strict CSP.
- Full-width workspaces, categorized sidebar/mobile disclosure, imports, bibliography review, editor recipe and downloads are preserved. Explicit output allowlisting covers126 files; the offline ZIP contains shared assets/notices.
- CFF-derived APA, Chicago, MLA, BibTeX and ORCID;18 dependency credits/license texts and combined `notices.txt`.
- Cite-owned CSS scopes legacy styles away from the kit. A320px wide-font overflow was repaired by removing only the extra narrow navigation gap. The canonical tagline **Every claim. Every source.** is now configured for every shared masthead. Small screens reserve space for How to cite and may wrap the subtitle; the GitHub banner keeps the tagline on one line.
- Graphical GitHub entry: six self-contained authored SVG UI assets reuse the existing mark and navy/cyan/gold palette; a brief README leads with the masthead, large website/Playground buttons, brief overview and Guide/Import/Download buttons. Detailed API material is linked, not duplicated.

## Acceptance and evidence

Local environment: Node22.24.0, dedicated Chromium159.0.8154.6; minimum Node22.13.0 also passes the focused backslash tests. No everyday browser or private corpus used.

- Full475 serial units, build, reader/browser suite and `npm run test:learn` pass. Learning coverage includes editing/reset/errors, sanitizer, keyboard/Spanish, native imports, cross-page anchors, editor Cancel/convert/staging/export/Undo, bibliography consent/recovery/metadata review, extracted starters/offline ZIP and missing-asset failures.
- Shared-shell checks verify pinned bytes, strict CSP/markup on32 pages,1300px78px-height and375px reflow, menus/Escape/focusout/skip/current page, four clipboard formats, notices, project-relative links and9 routes ×4 widths ×2 schemes. Responsive checks cover1440/820/640/390/320px; a wide-font regression requires no page overflow or overlapping navigation labels.
- Independent reader review: **PASS UI/accessibility**, **PASS reader copy**, **PASS documentation/citation/provenance**. It independently checked320/390/768/1440px, keyboard/copy and zero automated WCAG A/AA violations on Playground plus three information pages. This is bounded browser evidence, not screen-reader certification.
- Draft candidate acceptance: **PASS** at `fda2332`, Agent Mail `mail-ad886bb5-d71e-43d0-9800-71ffa1831c2c`. Draft independently compared kit/served bytes, followed29 linked routes in Chromium/WebKit at1300px light /375px dark, checked branding/chrome/height/reflow/skip/menu, Playground editing, CFF formats/ORCID and all32 offline pages. It reused parent evidence for npm checks, full imports, clipboard and other widths.
- Independent GitHub reader-copy/visual review **PASS** after fixing button icon gaps and right insets. Actual GitHub rendering passes at1300/390px: all six images load, labels are meaningful and no overflow occurs. Randal accepted the design and final one-line tagline. Default-branch banner commit `cbe9d72cd8a708c12f53408efe378fb45f8d6a0b` follows graphical entry `6045810`.
- Two pre-publication builds matched122 public files excluding archives/build receipt. Staged checks pass before each commit. Raw logs/reports/screenshots: `.inator/evidence/masthead/` and `.inator/evidence/github-front/`.

## Publication execution

Randal authorized website publication and explicitly approved the [250→500ms hosted smoke-guard policy](../proposals/hosted-import-timing.md). Other assertions, both APIs, input sizes, isolation/warm-up and8-second timeout are unchanged. This is not an importer performance improvement.

| Run | Result and bounded correction |
| --- | --- |
|53185755643|Ubuntu parallel test files: existing250ms guard failed at301.5ms; serial test execution adopted.|
|53185953633|Ubuntu serial: analysis272.4ms; retained failure.|
|53186383569|One independently reviewed macOS trial: analysis299.4ms; stopped runner trials and restored Ubuntu.|
|53191478015|Approved500ms guard passed; responsive screenshots failed on Mac-only `/private/tmp`; use OS `tmpdir()` instead.|
|53191968211|Narrow layout failed; reproduced3px overflow with a wide fallback font at320px and repaired consumer spacing, retaining assertions.|
|53192880133|All unit/build/learning/reader/consistency checks passed at `a2f4243f0410fe608e57472f37e9123033473d7c`; environment correctly refused the review branch.|
|53193503380|Main-owned workflow `e68a9cec7750499b5eb05df84f6e84b34d0c1d65` checked out that exact source, reran every gate and successfully deployed Pages.|

Existing environment rules remain unchanged. The optional main-owned dispatch input validates a full source SHA; `BUILD.json` identifies checkout source separately from workflow revision. Main received README/graphics/docs/workflow changes, not experimental product implementation. Documentation-only main commits skip the old-main Pages push workflow to avoid replacing the selected website.

Initial live provenance correctly reported generated changes: three compiler/tools/import bundles embedded old package test-script metadata. Refreshed those bundles and their standalone copies; the diff is only those script strings. Canonical tagline rollout includes this synchronization so the final build can identify a clean committed tree. Live bytes, source receipt and offline ZIP are verified before closeout.

## Coordination and remaining boundary

Steward Agent Mail `cite-main` is canonical; Draft is `draft-editor`. Draft checked the live address/commit and closed historical issue226. Final live acceptance is recorded separately from candidate acceptance below.

No new library tag/package release, artwork replacement, reader redesign, grammar migration, public evidence API, private corpus, inference, storage service or fleet upgrade. The separate hover-fix release candidate and [bounded work loop](../plans/cite-work-loop.md) remain independent. Native Safari/VoiceOver/physical-device testing is unverified; Draft’s WebKit result is attributed above. Shared-kit defects go upstream and are repinned.

The new tagline-separation regression caught a wider Linux citation badge during run53194584793. Increased the consumer mobile reserved space from6.6rem to8rem; typography and the kit remain unchanged. Kept the geometry assertion and added actual viewport/edge diagnostics. Focused checks pass before retrying the exact source.

## Final publication receipt

Public site: [cite.inator](https://randal-cox.github.io/cite.inator/). Source commit `7163effc2d567dccf20741aa7072be7f3ad8f955`; protected-main workflow revision `cbe9d72cd8a708c12f53408efe378fb45f8d6a0b`; [Pages run53195118389](https://github.com/randal-cox/cite.inator/actions/runs/53195118389) **SUCCESS** for every unit/build/reader/learning/consistency gate and deployment, on Node22.13.0 / dedicated Chromium159.0.8154.6.

Cite’s live audit **PASS**: `BUILD.json` names that exact source, `uncommittedChanges:false`, `privateCorpusIncluded:false`; served kit CSS/JS/mark/license hashes match the unchanged0.0.1 pin. All32 public HTML routes and all32 HTML files inside the125-file offline ZIP carry the canonical tagline **Every claim. Every source.** The downloaded archive’s source receipt matches the live revision. Public browser checks pass at1300/390/320px, including loaded branding, no sideways scroll, menu/Escape, CFF/ORCID formats,18 dependency credits and saved import startup, with no page exceptions. Raw receipt: `.inator/evidence/masthead/live-verification.json`; screenshots/logs retained alongside it.

Default GitHub banner is independently verified to serve the accepted single-line text at `cbe9d72`; the About description uses the same tagline. The approved extra padding is retained. The corrected generated bundle metadata is committed, and the final receipt is clean. No new library version, tag, package publication or experimental host activation is included.

Implemented: **yes**. Locally verified: **yes**. Candidate adopter review: **PASS**. Published and Cite-live-verified: **yes**. Final Draft live verification / historical issue226 closure: **PASS**, reported in Agent Mail `mail-bca7aa3d-c3e9-4ffd-aecf-58947e53e9be`. Draft checked29 linked pages in Chromium/WebKit at1300/375px, shared-kit bytes, header/logo/height/skip/menu, Playground startup and CFF version0.6.2. It reused parent evidence for full imports, offline and npm checks. This completes the bounded Cite website/publication deliverable; adjacent library/host work stays in the work loop.
