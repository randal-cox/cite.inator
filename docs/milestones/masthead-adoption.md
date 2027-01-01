# Mini-milestone — Masthead 0.0.1 adoption

**Local implementation complete; candidate verification recorded below. Maintainer/adopter review and deployment remain pending.** Randal authorized incorporation and requested a small milestone. No new Cite version is assigned. Published Cite 0.6.2 remains immutable.

## Concrete deliverable

A locally reviewable learning website using the unmodified Masthead 0.0.1 kit, retaining Cite's existing logo, categorized Playground, import/bibliography tools, editor recipe, Guide and downloads. Shared information pages include How to cite, License and Built with.

## Delivered

- Pinned `v0.0.1` / `fb9d3bbade6ab958b7d42176b84a8d471e733784` under `learn/vendor/masthead-inator/`, with byte hashes, MIT license and provenance. This supersedes the original 0.0.0 offer; 0.0.1 adds chrome-only components needed by Cite's existing build. No edits to kit files.
- Workspaces use shared `masthead()`/`footer()` with `masthead.css` and `kit.js`. Information pages use `shell()` and the shared page functions. Product configuration stays in `learn/site.config.mjs`; the existing logo supplies local artwork and favicon.
- Primary links are Playground, Import, Guide, About and How to cite. Brand returns to Playground. Footer links Built with, License and GitHub and shows the library version. Existing public HTML routes remain available; `tutorials.html` still redirects.
- Removed the old Playground JS dependency on header IDs, limited consumer CSS to its own surfaces, preserved original main classes/legacy anchors, and supplied the shared skip target. Import JSON configuration remains inert data under strict CSP.
- Preserved full-width light workspaces, grouped sidebar/mobile disclosure, imports, bibliography review, editor and downloads. Offline ZIP includes shared chrome and notices. Explicit public route allowlisting remains in force: 126 files / 32 HTML documents.
- How to cite derives APA, Chicago, MLA, BibTeX and ORCID from `CITATION.cff`. Built with identifies 18 shipped projects/dependencies and provides their license texts; `notices.txt` combines notices.

## Acceptance and evidence

Working-tree candidate based on Cite `7fc847ab55d2753a76088d887bf8fbc45b018018`. Environment: Node 22.24.0, dedicated Playwright Chromium 159.0.8154.6 (`PLAYWRIGHT_BROWSERS_PATH=/private/tmp/cite-nag-browser`). No everyday browser or private corpus used.

- `npm run build:learn`: PASS, 126 allowed files / 32 pages; pin hashes and local links verified.
- `node test/learning-browser.mjs`: PASS, project-subdirectory hosting, local examples, editing/reset/errors, sanitizer, keyboard/help/Spanish, native imports, cross-page anchors, editor Cancel/convert/staging/export/Undo, 404 guards and extracted copied/offline ZIPs.
- `node test/bibliography-workspace-browser.mjs`: PASS, import/review, Cancel/Undo, recovery, malformed working copies, consent, evidence visibility, history pruning, keyboard/mobile and targeted accessibility.
- `node test/responsive-review-browser.mjs`: PASS, categorized Playground at 1440/820/640/390/320px, selected downloads, in-place lookup mode, synthetic DOCX affiliation superscripts and progress/review queues.
- `node test/masthead-browser.mjs`: PASS for pinned bytes, strict CSP/shared markup on all 32 pages, menus/Escape/focusout/skip/current-page state, four clipboard citations, notices, project-relative links and nine routes at four widths in light/dark schemes. Explicit online-demo requests are blocked during chrome checks. All non-redirect routes also pass the exact 1300px / 78px masthead-height and 375px no-sideways-scroll checks.
- `node --test --test-concurrency=1 test/*.test.mjs`: PASS, 475 tests. An earlier concurrently loaded run exceeded the existing importer timing budget (259ms); limits were unchanged and serial execution passed. Raw failure and rerun retained.
- `npm run test:browser`: PASS, including source/copied reader, focus, CSP, no-JS, narrow, hostile-host, import, Zotero adapter, library and composed-import regressions.
- Independent `masthead_reader_review`: **PASS UI/accessibility**, **PASS reader copy**, **PASS documentation/citation/provenance** for local candidate readiness, with no blockers or required changes. Independently checked 320/390/768/1440px, keyboard/skip/menu/copy and zero automated WCAG A/AA violations on Playground plus three information pages. Parent business evidence reused.

Raw logs, independent report, copy capture and screenshots are retained under `.inator/evidence/masthead/`. Documentation is synchronized in [the learning-site guide](../learning-site.md). `npm run test:learn` passes as the combined command, including the new shell check. Two independent builds produce identical 122 public files (archives excluded); `npm run checkin:check` passes on the explicitly staged candidate. The upstream README link-scan exception is limited to the byte-pinned kit guide, whose relative links refer to the upstream example/try project.

Implemented and locally integrated: **yes**. Verified: **as bounded above**. Draft/adopter verification of this candidate: **pending**. Maintainer acceptance: **pending**. Deployed/released: **no**. This preview is built from the current review branch, which also contains the separately unreleased hover-focus repair; it is not a rebuild of the immutable 0.6.2 release.

## Coordination

Steward Agent Mail `cite-main` is canonical. Original offer `draft-cite-masthead-0001`; follow-up `draft-cite-masthead-0002` and Draft's release notice supplied 0.0.1. Replies `cite-draft-masthead-0001`/`0002` acknowledge scope, tagline, menu/logo/build choices and acceptance boundary. Historical issue226 is a reference checklist; new coordination is not duplicated there.

## Known limits and follow-up

The local implementation/verification stage is closed, with a concrete preview for maintainer review and Draft's requested candidate check. Deployment and any library release require their own acceptance. No full release artifact or live-site acceptance is claimed; native Safari, VoiceOver and physical-device coverage remain unverified. Automated accessibility is bounded browser evidence.

No new artwork, reader redesign, grammar, public evidence API, private corpus, inference, fleet upgrade or deployment. The separately verified hover repair 446c959 remains unreleased. Commons PR-preview launcher adoption, tag-language decisions, Docs attachment integration and post-Draft 1.0 claim checking stay separate; they do not hold this website stage open. Shared-kit defects should be fixed upstream, then repinned.
