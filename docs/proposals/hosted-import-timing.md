# Decision: hosted importer smoke-test timing

**Approved by Randal in this thread; the single smoke-guard change is implemented and passed hosted CI. No other assertion or publication gate is bypassed.** Randal authorized Masthead website publication. All local 475 units, full browser/learning flows, independent reader review and Draft Chromium/WebKit candidate acceptance pass. Earlier hosted runs failed only `test/import-backslashes.test.mjs` against its existing 250ms per-API budget.

| Hosted run | Execution | Failing measurement |
| --- | --- | --- |
|53185755643|Ubuntu / Node 22.13.0 / parallel test files|partition 301.5ms|
|53185953633|Ubuntu / Node 22.13.0 / serial test files|analysis 272.4ms|
|53186383569|single macOS trial / Node 22.13.0 / serial test files|analysis 299.4ms|

The same test passes locally, including on Node 22.13.0. These are wall-clock results from an isolated child process with a 4,000-backslash warm-up and 40,000-backslash measured input. No evidence establishes that 250ms is hardware-independent. Repeated deployments are stopped. The fresh review explicitly opposed parser optimization as a website prerequisite, threshold changes without approval, skipped checks and runner success-hunting.

## Concrete proposed change

Randal approved changing only the CI smoke guard from 250ms to 500ms in the assertion at the end of `test/import-backslashes.test.mjs`. Keep both public APIs, input size, child-process isolation, warm-up, exact-source regressions and 8-second process timeout. A reviewable one-line diff is prepared in `.inator/proposals/hosted-import-timing-500.patch` and the same one-line change is now applied. Retain serial tests and return the Pages build runner to its original Ubuntu platform after the unsuccessful macOS trial.

This explicitly relaxes that smoke-test gate; it is not a performance improvement. The [accepted issue 99 report](https://github.com/randal-cox/cite.inator/blob/codex/cite-0.6-zotero/docs/quality/2026-12-23/import-backslashes-99.md) still records 58/101ms medians on the measured local environment versus the original 1,162/2,327ms, and preserves the unmet 50ms/roughly-linear target. Those former measured medians exceed 500ms, but no new hosted assay of the former code is claimed. Verify the unchanged output tests and complete the entire Pages workflow with the revised guard; do not call it published before live verification.

## Alternative

Keep 250ms and defer Masthead publication while a separately scoped importer/Marked performance repair is designed and reviewed. That reopens work explicitly deferred after the accepted 0.6.2 repair; it is not a routine prerequisite silently added to the website milestone.

The [check-in procedure](../checkin-procedure.md) requires applicable checks and explicit final acceptance. User AGENTS instructions prohibit silently weakening required release checks. Hence the loop can prepare fixtures, isolated patch candidates and owner coordination, but publication stays at this explicit policy/scope decision.
