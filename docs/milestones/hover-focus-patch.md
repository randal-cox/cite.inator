# Isolated hover-focus patch candidate

**Preparation complete; superseded by the [0.6.3 candidate](0.6.3.md).** This branch starts at released Cite0.6.2 (`2b214dc8c35d6f86af0cdb5117b5c1e503875827`) and carries only the existing repair from `446c959`, its regression and this documentation. Randal asked the outstanding-work loop to prepare what can move independently. No patch version or publication is assigned here.

## Delivered

Hover opening captures the actual focused editor through open shadow roots immediately before opening the popover. It restores that element and leaves the caret in place. Click and keyboard opening still focus the heading. Source and copied standalone browser bundles are synchronized. The existing dedicated regression is called by the browser suite.

No experimental material/review/model APIs, Masthead changes, grammar changes or other review-branch features are included. Closed shadow roots remain opaque. Published0.6.2 files and tags are unchanged.

## Acceptance and evidence

On Node22.24.0, the clean isolated checkout installed its pinned dependencies, rebuilt successfully, and passed all440 baseline unit tests using serial file execution. Dedicated Chromium159.0.8154.6 passes12 source/copied cases: page/shadow textareas, one/two-root contenteditable typing at the same caret, and click/keyboard heading focus. The rebuilt reader bundle is byte-identical to the current already-reviewed reader bundle, so the accepted full-reader evidence for that exact code is reused. No repeated broad browser assay or new adopter result is claimed.

Raw preparation logs are retained in the parent checkout under `.inator/evidence/hover-focus-patch/`. The original regression sensitivity and full-reader checks remain recorded with repair446c959. Fast staged checks pass before check-in.

Draft Agent Mail `mail-e6fc4932-57ea-4eb6-9981-457bf13832dd` confirms the fix is not adopted: Draft still vendors tagged0.6.2 and waits for a tagged release, with no urgency. It has not checked this candidate.

## Known limits and follow-up

This historical preparation stage is closed. Randal subsequently requested ASAP completion; current0.6.3 candidate status and final release gates are in the linked versioned record. The separate website timing gate was resolved by explicit maintainer approval and does not change this runtime repair.
