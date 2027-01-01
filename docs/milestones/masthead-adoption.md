# Mini-milestone — Masthead 0.0.1 adoption

**Local implementation complete; candidate verification recorded below. Maintainer publication authorization and Draft candidate acceptance received; the approved timing policy is applied and full Pages verification is running.** Randal authorized incorporation and requested a small milestone. No new Cite version is assigned. Published Cite 0.6.2 remains immutable.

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

Implemented and locally integrated: **yes**. Verified: **as bounded above**. Draft candidate verification: **PASS** at `fda2332`, reported through Agent Mail `mail-ad886bb5-d71e-43d0-9800-71ffa1831c2c`. Draft independently compared pinned/served kit bytes, followed29 linked routes in Chromium/WebKit at1300px light /375px dark, checked the logo/chrome/height/reflow/skip/menu, Playground editing, CFF formats/ORCID and all32 offline pages. Draft explicitly reused parent evidence for npm checks, end-to-end imports, clipboard and other widths. Randal subsequently authorized publishing this Masthead website and making the GitHub-to-docs path prominent. Live deployment/verification: **running after approved timing-policy and portable-path repairs**; no new library package/tag authorized. This preview is built from the current review branch, which also contains the separately unreleased hover-focus repair; it is not a rebuild of the immutable 0.6.2 release.

## Coordination

Steward Agent Mail `cite-main` is canonical. Original offer `draft-cite-masthead-0001`; follow-up `draft-cite-masthead-0002` and Draft's release notice supplied 0.0.1. Replies `cite-draft-masthead-0001`/`0002` acknowledge scope, tagline, menu/logo/build choices and acceptance boundary. Historical issue226 is a reference checklist; new coordination is not duplicated there.

## Known limits and follow-up

The local implementation/verification stage is closed and Draft's candidate check passes. Randal authorized website publication; publish through the existing Pages workflow and report the exact deployed commit. Make a prominent website link on the default-branch README without merging unrelated experimental source. No new library artifact or live-site acceptance is claimed yet; native Safari, VoiceOver and physical-device coverage remain unverified. Automated accessibility is bounded browser evidence.

No new artwork, reader redesign, grammar, public evidence API, private corpus, inference, fleet upgrade or deployment. The separately verified hover repair 446c959 remains unreleased. Commons PR-preview launcher adoption, tag-language decisions, Docs attachment integration and post-Draft 1.0 claim checking stay separate; they do not hold this website stage open. Shared-kit defects should be fixed upstream, then repinned.

## Publication plan

GitHub main remains at the accepted older website tree `25ee2d8`; the current review branch includes released0.6 library work plus separate unreleased repairs/experiments. Use an isolated documentation-only main commit for the prominent linked screenshot/title/website/Guide/Playground/Import links, and dispatch the existing Pages workflow for the reviewed website branch. Published library artifacts stay unchanged. Cite’s GitHub homepage already names the docs site. Draft will check the live address before closing its historical checklist.

### Pages execution correction

The first authorized Pages run [53185755643](https://github.com/randal-cox/cite.inator/actions/runs/53185755643) failed its existing long-backslash timing budget under concurrent test-file execution (301.5ms). No deployment occurred. `npm test` now runs files serially, matching the previously accepted local execution; assertions and timing limits are unchanged. Re-run the complete command and Pages workflow, retaining the failed log. This is test-runner execution only, not an importer performance claim.

The serial Ubuntu run [53185953633](https://github.com/randal-cox/cite.inator/actions/runs/53185953633) still measured272.4ms for analysis against250ms. A bounded fresh reviewer recommended **NARROW: one macOS build-runner trial**, preserving all commands, Node22.13.0,250ms assertion and8-second process timeout; deploy remains Ubuntu. This aligns the timing gate with the accepted Apple Silicon environment without claiming Linux timing passed. Both Linux failures remain unresolved evidence. No parser/Marked optimization, skipped checks, success-hunting across runners or relaxed threshold is authorized by this correction. If the macOS trial fails, stop and reassess scope. Raw verdict: `.inator/evidence/masthead/pages-blocker-review.md`. The standard `macos-15` runner is documented in [GitHub’s runner reference](https://docs.github.com/en/actions/reference/runners/github-hosted-runners).

### Publication stopped at the timing gate

The single macOS trial [53186383569](https://github.com/randal-cox/cite.inator/actions/runs/53186383569), commit `4e3ca799b392aff8a773a3e765b3f7e5719a6276`, also failed only the existing timing guard: analysis299.4ms against250ms. No upload/deployment occurred. Publication retries are stopped; all three failed logs remain under `.inator/evidence/masthead/`. The same three backslash tests pass locally on minimum Node22.13.0, so local success cannot stand in for hosted CI. Next decision: commission a separate bounded performance repair or explicitly revise the hardware-sensitive timing policy; do not weaken it as a side effect of Masthead work. The unchanged website remains locally verified and adopter-accepted.

GitHub prominence is independently complete: documentation-only main commit `60179494201e9995231e41d46acd7777e8135b80`, verified through GitHub’s default README, with a linked full-width existing screenshot, large website CTA, Guide/Playground/Import links and repository description/homepage. Published library tags/artifacts are unchanged.

The failed macOS runner trial was reverted to the original Ubuntu build configuration without dispatching again. The [concrete timing-policy proposal](../proposals/hosted-import-timing.md) offers a one-line250→500ms smoke-guard change for Randal’s explicit decision; it is not applied. Otherwise publication remains deferred behind a separately scoped performance repair.

### Timing-policy acceptance

Randal explicitly approved the prepared250→500ms smoke-test proposal in this thread. Applied only that assertion change; both APIs,40,000-character runs, child isolation, warm-up, source/output checks and8-second timeout are retained. Serial test execution and original Ubuntu Pages runner remain. Re-run the relevant test and complete workflow before claiming deployment.

The approved-guard run [53191478015](https://github.com/randal-cox/cite.inator/actions/runs/53191478015) passed unit tests, build, full reader/browser checks, learning workflows and bibliography review, then exposed a Linux portability defect in responsive screenshot output (`/private/tmp` does not exist). Replaced that Mac-specific output prefix with `join(tmpdir(), ...)`; all assertions remain unchanged. Re-run the responsive test and workflow before deployment.

### GitHub graphical entry refinement

Randal requested a stronger graphical masthead and buttons with a brief overview, then accepted the resulting direction in this thread. The 231-word README replaces the long API narrative with links. Six authored, self-contained SVG UI assets in `docs/github/` reuse Cite’s existing logo and navy/cyan/gold colors; no kit files or runtime UI changed. Independent reader-copy/visual review PASS at desktop/390/320px after resolving icon/label and right-padding findings. Actual GitHub rendering is verified after the documentation-only main push. Its commit skips the old-main Pages workflow intentionally, so it cannot overwrite the separately checked Masthead website; required README staged checks still run. Raw review/screenshots: `.inator/evidence/github-front/`.

Graphical GitHub entry published at default-branch commit `6045810542ac4ce30b281e8900ce1903c12d1978`. Dedicated Chromium verified actual GitHub rendering at1300/390px: all six images load, linked-image labels are present and no page overflow occurs. Screenshots are retained under `.inator/evidence/github-front/github-*.png`. This closes the graphical README stage; website deployment remains separate.

Run [53191968211](https://github.com/randal-cox/cite.inator/actions/runs/53191968211) passed the timing and browser gates but found narrow responsive overflow. Reproduced a3px navigation overflow at320px with the wider Verdana fallback. Cite’s consumer stylesheet removes only the extra navigation gap below360px; the shared kit is unchanged. The responsive test retains its no-overflow assertion, adds viewport diagnostics and a wide-font/non-overlapping-label regression, then restores the ordinary font. Re-run focused checks before publication.

Focused responsive and shared-shell checks PASS after the narrow-font repair, including all existing flows and the new non-overlapping labels. The workflow now runs learning checks before the longer reader suite to surface website failures sooner; both complete suites remain mandatory.
