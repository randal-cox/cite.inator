# Import backslash scan — bounded repair and remaining limit

Own-code scanner repair: **PASS**. [Draft99](https://github.com/randal-cox/draft.inator/issues/99): **maintainer accepted the measured performance as sufficient** (Randal: “I declare that close enough!”). The original under-50-ms/roughly-linear target is not met; further dependency optimization is no longer a completion requirement for this repair.

The importer now discovers each decoded backslash run's end once. Literal characters and UTF-16 source-offset append logic remain unchanged. A deterministic differential assay against release0.6.1 commit4e6aa4fb502ce01f06b5a906ad238eb38d3dc93e compared1,200 synthetic sources across text/Markdown/HTML and cite/ref keywords: all7,200 full extraction results match, including5,241 protected-marker cases. Entities, escaped braces, astral characters, CRLF and incomplete markers are included.

All440 unit tests PASS on Node22.24.0, including source-span regressions and an isolated40,000-backslash responsiveness guard. The released implementation fails that new guard. Its generous250ms threshold catches the old multi-second regression under CI load; it is not evidence of the issue's stricter50ms criterion.

Precise measured input lengths were count+18 characters. At40,000 backslashes, released partition/analyze measured approximately1,162/2,327ms. With the scanner repair, medians of seven runs were58/101ms. The residual cost scales poorly in Marked's inline punctuation masking; the protected-marker scan itself is linear. The original under50ms and roughly-linear public API targets remain unmet. Randal accepted these measured results; the residual dependency cost is a known limitation rather than a blocker.

Independent fresh review by import99_fresh_review: scanner repair **PASS**, original performance target **not met** (review before maintainer acceptance); recommendation **retain this repair and defer Marked-specific shortcuts pending a separate scope decision**. A no-emphasis shortcut would depend on private rules, require default tokenizers/no extensions or hooks, and help only a restricted input class. No dependency fork, global monkeypatch, parser shortcut or weakened acceptance is included.

Local assay scripts/results and timing logs are retained under .inator/evidence/import-backslashes-99/. Baseline temporary source can be recreated from the exact release commit. No private corpus was used. Browser/library integration and publication remain separate; no release is authorized by this source checkpoint.
