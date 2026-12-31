# Revision-bound citation review rehearsal

**Status: experimental implementation and synthetic editor rehearsal, unreleased.** This is stage3 of the [scholarly evidence workstream](scholarly-evidence-workstream.md), coordinated in [draft181](https://github.com/randal-cox/draft.inator/issues/181), following the [material contract](materials-contract.md). The [shared PRD](../design/shared-citation-evidence-prd.md) remains authoritative for the intended product. Field names and host integration still need owner agreement; no release version or live provider is activated. Draft's [reported maintainer decision](https://github.com/randal-cox/draft.inator/issues/181#issuecomment-8104517633) places claim checking after draft1.0: keep this fixture-only and do not bind public contracts yet.

## Records and current scope

The isolated [review module](../../src/evidence-review.mjs) uses the existing citation compiler, annotation source ranges and portable content hashing. It adds no parser grammar, store, model provider, identity registry or publication service.

| Function | What it establishes |
| --- | --- |
| `createReviewInventory` | Exact manuscript revision/source/cache identities and canonical citation uses, including bibliography-only items. Current occurrence IDs are scoped to this inventory, not promised stable across revisions. |
| `createReviewRequest` | A claim/context range containing each selected citation's actual source range; purpose and selected work-bound materials; exact file/extraction revisions, authorized text and page mappings; explicit processing-decision reference. |
| `createModelReviewInput` | Explicit host-approved context and source selection, with the exact captured claim, processing-decision/provider binding, prompt/model identity and minimal provider messages. No automatic disclosure approval or redaction. |
| `recordAssessment` | Host-supplied actor/execution provenance, exact request and model-input keys, intellectual outcome/rationale, inspected ranges and exact passages. The model cannot set its own human actor through result text or claim inspection of a source excluded from its input. |
| `recordResolution` | A human's reasoned disagreement, deferment or repair, linked to the original assessment and resulting request; an optional existing host contribution reference. |
| `recordHumanDecision` | A human's accept/changes-requested/withdraw statement for exact inputs, with applicable assessment references and its predecessor decision. |
| `reviewCoverage` | Missing canonical uses, per-use source coverage, unresolved concerns, decision conflicts/withdrawals and stale assessment IDs for the designated human reviewer. |
| `recordCitationSignoff` | A human's explicit final statement bound to the current citation inventory, supplied review units and current review state. |
| `citationSignoffStatus` | Fresh applicability of that saved signoff after source changes, withdrawals, new concerns or changed review state. A stored signoff is historical evidence, not a permanent publication flag. |

Every record preserves whether the work is `fixture` or `live`. Content keys use the existing hash implementation and canonical object-key serialization; they detect changed data, not identity forgery. Hosts still authenticate actors, authorize processing/disclosure, order and persist their own records, check current permissions and provide truthful execution provenance.

The host supplies the reviewer separately from model output. An agent assessment requires a host execution ID, provider/model IDs, prompt version, evidence mode, exact `requestKey` and exact model `inputKey`. A delayed old execution cannot be attached to a repaired claim even when its quoted source passage still exists. Commons `requestId` can carry the captured model-input key. No provider invocation follows merely from creating a request.

## Scientific-integrity boundaries

- Inventory uses are cross-checked against exact source ranges produced by cite's existing annotation logic, now shared internally in [source-ranges.mjs](../../src/source-ranges.mjs). That function body is unchanged. A selected citation must belong to the unit's context; a matching work ID alone is insufficient.
- Some supported renderer inputs, notably encoded HTML markers, lack an exact conservative source map here. They remain in inventory with `citation-source-map-incomplete` and cannot receive a completed signoff. This is an explicit integration gap, not permission to drop the uses or guess positions.
- An assessment declares the `citationUseIds` its judgment concerns and records `coveredUseIds` separately. Completion requires readable, authorized, inspected material bound to each cited work. Another cited work's passage, a denied/uninspected source or manuscript-context material cannot silently stand in for that work.
- Exact quotes are taken from the bound extraction range and must fall within declared inspected coverage. Available PDF page maps retain PDF page number and a distinct printed label when known. Text ranges and extraction revisions remain available when no page mapping is known. Neither range declarations nor a checkbox prove what somebody read.
- Qualifying/challenging/not-located/insufficient outcomes remain unresolved until the responsible human repairs the input or records a reasoned disagreement. Reopening a concern restores that unresolved state. Model agreement alone never completes human review.
- Repair invalidates old applicability. The old assessment/decision stays in history, and the current claim needs a fresh applicable assessment and human decision. New citations or changed reference metadata cannot inherit an older inventory's completion.
- Coverage and signoffs are scoped to **canonical citation uses and supplied review units**. `paragraphCompleteness` remains `host-not-verified`. This prototype does not claim that all uncited paragraphs, figures or host-specific projections have been enumerated. The intended document-wide workflow still requires draft/host coverage integration before it can report the PRD's complete manuscript review.

## Real editor, simulated assessment

The [browser harness](../../test/evidence-review-browser.mjs) mounts actual draft editor source through its existing interfaces, read-only, together with the existing Commons workspace revision store and `createModelWorkHandler`. The [host fixture](../../test/fixtures/evidence-review-host.mjs) supplies an explicit prepared-response provider and a simulated human identity. Its page labels both. It does not call a real inference provider or install a model.

The first claim overstates the [synthetic paper](../../test/fixtures/materials.mjs). The Tools action **“Does this citation do what I claim it does?”** records a qualifying fixture response. The simulated human requests changes, edits the actual draft text and saves a coherent host snapshot. A repair record links the old finding and new request to the Commons revision reference. A second prepared response uses the source's direct university-sample passage. Even agreement leaves Finish disabled until the human explicitly accepts responsibility. Final signoff and provenance survive reopen. Unsaved edits display “Unsaved changes need review” rather than continuing to display completion.

The host snapshot stores source, cache, bindings, original fixture bytes and review history together. Human material links and embedded JSON name the same authorized paper/supplement revisions; served PDF bytes match the revision digest. Private fixture materials stay out of that view. This is a synthetic host composed from real editor/Commons components, **not integration into the current docs or CMS application schema**, a real upload/retention service, actual human attestation or model-quality evidence.

```sh
node --test test/evidence-review.test.mjs test/review-input.test.mjs

PLAYWRIGHT_BROWSERS_PATH=/path/to/dedicated-playwright-browsers \
CITE_REVIEW_DRAFT_ROOT=../draft.inator \
CITE_MATERIALS_COMMONS_STORE=../docs.inator/node_modules/@inator/ui/src/workspace-revisions.js \
CITE_REVIEW_COMMONS_MODELS=../inator/packages/models/src/index.js \
node test/evidence-review-browser.mjs
```

The harness serves only tracked draft `src`/`vendor` files, explicit fixture modules and synthetic assets on a temporary loopback origin. It changes no other checkout and uses the dedicated Playwright browser.

## Processing and disclosure still owned by the host

Requests retain raw workspace context, including source-only fields if the supplied range contains them. **Do not serialize a whole request as a provider message or public export.** A real host must first make an audience-authorized/redacted context projection, explicitly select the permitted source text and provider, and retain that job's input/provenance. Material visibility alone does not authorize model processing. `createModelReviewInput` provides that explicit projection seam: callers supply the matching processing decision and provider, model/prompt/projection IDs, context text, citation-use IDs and material IDs. It never defaults to serializing the private request. The claim must exactly match the captured claim; a host cannot silently weaken it while redacting context. If that claim cannot be disclosed, create a new request with a permitted claim range instead. The library does not certify that the host's context projection preserves all relevant meaning.

Provider messages contain only that claim/context, selected citation purposes/material bindings and selected extraction text with exact file/extraction identities and page maps. Workspace metadata, actor identities, source URLs and labels are omitted. The input record is private audit data, not a public export. The fixture persists it alongside the assessment and passes only its messages through Commons. The prepared provider still uses explicitly selected synthetic material; this is not a production disclosure policy or automatic redactor.

Existing Commons model contracts are reuse points, not an assertion that a provider is configured in docs/CMS. The model work handler inspected here accepts local providers; a remote-provider capability needs its own established host implementation and policy. No new remote route, secret store, install action, scheduler or spending authorization is introduced.

Host contribution references and Commons execution IDs remain distinct from authorship, repair acceptance and human responsibility. The fixture references its actual Commons save revision for the repair; no points algorithm or separate credit ledger is added. Public actor identities and review exports still require their own host disclosure projection.

## Evidence and remaining work

- Full Node22.24.0 suite: **475 tests PASS** with `--test-concurrency=1`. Review/input tests: **24 PASS** on Node22.24.0 and minimum22.13.0. The 24 shared compatibility fixtures still pass both adapters (48 runs).
- Dedicated Chromium159.0.8154.6: **nine-case editor rehearsal PASS**, including current-state display after unsaved edits, exact public material identities/bytes and persisted assessment-to-model-input references.
- Draft pin: `d1605f28999b72fd134d54c2d90c88f86b397934`, from unmerged PR162, not draft main. Draft reviewed hook compatibility with main `fbacfc5` by inspection only; it did not execute this rehearsal. A later repin must test Revert invalidation. Commons revision module SHA256: `a05ff7df11896b0fc8a81c056beb9f3298b192dfc8ec5e7db19d543e1f3d289e`; models module SHA256: `545d74f4b28c8ac867b52ebb8eb7438df70d2581925dfd6fdcc5d66a35cc12ba`.
- Independent source/testing/scientific-integrity/reader-current-state review of the original records/editor deliverable at `287fe02` **PASS** after repairing three confirmed gaps: wrong-paragraph binding, grouped-source false completion and stale execution rebinding. Saved-signoff invalidation and the source-range reuse were independently checked. The reviewer reran17 tests and48 compatibility cases and reused the scoped browser evidence. The later explicit-input boundary is covered by the24 focused tests and parent editor rehearsal; no new independent verdict is claimed for it.
- One full-suite attempt run concurrently with Chromium exceeded the pre-existing250ms importer guard (analyze272.8ms). The isolated importer guard and subsequent full suite without concurrent browser load passed. Its threshold and the maintainer-accepted0.6.2 limitation are unchanged. The input-boundary update also hit that guard at255.0ms under default parallel unit load; all474 tests then passed serially, followed by475 serial tests after adding the exact-claim regression. The guard was retained. Original logs are under `.inator/evidence/review-contract/`; input-boundary logs are `/private/tmp/cite-review-input-*.log`.

This closes a **locally verified records/editor-adapter rehearsal deliverable**. Remaining: draft/host contract agreement; domain-schema integration with the selected first host, docs.inator; complete paragraph/host-projection mapping; actual-host context authorization/redaction and public-export projections; one genuinely opted-in provider assessment; real identity/permission checks and adopter verification. Stage1 compatibility decisions and stage2 owner agreement also remain open. No release, real model result or complete live workflow is claimed by these fixtures.
