# Scholarly evidence workstream

**Status: owner coordination and fixture-only planning; claim checking retains Randal’s later gate.** Randal confirmed the sequence: shared tag language → source-material attachments → claim checking with human responsibility. This workstream has no assigned release version. Published 0.6.2 and its verified draft adoption are complete; they are not prerequisites to reopen.

The [shared PRD](../design/shared-citation-evidence-prd.md) remains the product vision and requirements. This file owns the current execution sequence, acceptance boundaries and compatibility review. Draft's [PR132](https://github.com/randal-cox/draft.inator/pull/132) owns its proposed tag-language text. Avoid separately edited copies of either specification.

## Deliverables and completion boundaries

| Stage | Concrete deliverable | Observable completion | Exclusions and owner gates |
| --- | --- | --- | --- |
| 1. Tag-language agreement | A code-backed cite compatibility review, agreed shared fixtures and a scoped migration decision with draft. | Existing meanings and intentional changes are named; owners agree on parser/writer responsibilities; Randal decides any change to the approved authoring contract. | No global grammar rewrite, automatic manuscript migration, new parser framework, or unilateral changes to draft. |
| 2. Attachment contract | A versioned material manifest and synthetic paper/supplement fixture, plus the smallest host adapter rehearsal. | Human links and JSON name the same exact host-owned file revisions; private projections omit unauthorized metadata; save/reopen and stale binding behavior are exercised. | Storage stays with docs/CMS. Randal selected docs.inator as the first host; agree its current integration interfaces with Docs. No new storage service, library mirroring, or treating a fixture as live integration. |
| 3. First review loop | A revision-bound request/result/decision contract, then one opted-in source assessment → human repair → final human review in draft and one host. | Exact manuscript/source/extraction versions and actor provenance remain connected; changed inputs invalidate current completion; final responsibility belongs to a human; authorized export preserves the applicable history. | Reuse host model execution and contribution records. No fabricated model verdict, automatic publication, or inference that a checkbox proves reading. Live activation and spending require their actual host configuration. |

Contribution history and scoreboard projections follow the same attributed records, as defined in the PRD. They do not require another credit ledger or a points system before the first usable review loop.

## Coordination loop with draft

- Check Steward’s shared Agent Mail at `cite-main` at session start, before changing a shared contract, and at stage closeout.
- Keep PR132 and existing issues as historical specifications/evidence. Send new routine coordination through Agent Mail, with one thread per concrete request, a synthetic example and observable acceptance criteria; do not duplicate messages on GitHub.
- Send a useful update when there is a concrete proposal, an implementation commit/artifact, verification evidence, a changed assumption, or a decision needed. Include exact pins and distinguish implemented, locally verified, adopter-verified and released status. Avoid empty nudges and repeated evidence posts.
- Review draft's response before the next dependent change. Continue independent fixtures/documentation while waiting; elapsed time is not agreement.
- At roughly 90 active minutes, and before adding a substantial prerequisite, report what became usable, what remains, and the shortest route. Apply the repository's fresh-review rule after two checkpoints without an integratable result.
- Close each accepted deliverable explicitly. Host integration and live activation remain separate gates. Do not assign a release, publish, merge another project's PR, or silently change the scope through coordination.

## Stage 1: cite compatibility review

Reviewed against cite `701fd20a9d55e34641a1331f2e892b9b71db8beb` (0.6.2 implementation) and draft's proposal at `ab36e4cba8da8ddca004d6cb563f1885c7ffe2cb`. The observations below were exercised through public compiler/scanner/writer APIs on Node 22.24.0. No source was changed for these probes.

| Proposed change | Observed current contract | Recommended treatment |
| --- | --- | --- |
| Canonical pipes between options | Piped and space-separated forms compile to equal full results. Optional pipes are deliberate and tested in `test/notation-fields.test.mjs`; author examples use both. | Canonical pipes can be a convention for new shared writers. Continue reading current space-separated citations. Narrowing the author-facing promise needs Randal's decision. |
| Annotators emit pipes | `annotateMarkers` updates the cue while retaining existing separators, quoting and other fields. A no-pipe input stays no-pipe. | Separate creating a new marker from editing one field. Ordinary annotation must not become a separator migration. An explicit confirmed migration can change syntax. |
| `formatRecordId` emits pipes | This API encodes only an identifier; it has no option separators to emit. | Put writer acceptance cases on actual marker builders/import edits, not on the ID encoder. |
| Refuse reserved citation keywords | `citationKeyword:'ref'` currently works and has API, import and documentation coverage. | In a composed host, validate collisions against the host's registered tags before mounting. Do not break standalone custom-keyword readers globally without an agreed compatibility mode/migration. |
| Reserve `end`, `otherwise`, `case` as heads | `formatRecordId` emits those bare IDs today, while `list` becomes `local:list`. | New shared writers can use explicit `local:` IDs after agreement. Existing readers must retain old meanings until a deliberate migration. A generic block recognizer must not seize valid existing citations first. |
| A blank line ends every tag | Current scanner and Markdown compiler accept `{cite work` + a blank line + `locator:4}` as one citation. | This is an actual lexical change, not documentation-only alignment. Include its compatibility behavior in the decision and fixtures. |
| Balanced nested tags outside quotes | The current scanner stops at the first unquoted closing brace. A quoted `prefix:"see {ref eq:a}"` is one complete citation; the unquoted nested form is not supported as one complete marker. | Keep balanced nesting a separately scoped parser change. Cover scanner, item/option splitting, Markdown/HTML adapters, annotation, import-protection ranges and exact offsets together. Do not fix only the final brace search. |
| Preserve unknown tags/options and reserve private `comment:` | Source preservation and reader disclosure are different projections. cite already removes source-only fields before reader fallback. | Shared fixtures must verify both byte-preserving editing and omission of private fields in public render/export, including unknown tags and malformed input. |

Source references: [compiler/scanner/ID writer](../../src/compiler.mjs), [option spans](../../src/notation-options.mjs), [annotation](../../src/tools.mjs), [import edit writer](../../src/import-review.mjs), [optional-pipe regressions](../../test/notation-fields.test.mjs), [identifier regressions](../../test/identifier-format.test.mjs).

### Small shared fixture set to agree first

1. Existing piped, unpiped and mixed markers; editing a cue changes only the owned value and is idempotent.
2. Standalone custom keyword versus a real host tag collision; an error names the conflicting owner before content is changed.
3. Bare and explicit local IDs named `end`, `otherwise`, `case`, `list` and `endnote`.
4. Single-line, single-newline and blank-line inputs; unfinished quotes and nested braces; exact UTF-16 offsets, including astral characters.
5. Literal code and HTML comments, escaped delimiters, grouped items, unknown options and private comments; test Markdown and HTML independently.
6. New marker generation versus confirmed migration versus no-op load/save, with byte-preservation and second-pass invariants appropriate to each operation.

The generic grammar should describe structural tokens; cite remains the semantic authority for citations. Shared fixtures can start as data without moving packages or adding a parser dependency. Any later common implementation needs owner agreement and evidence of reuse.

### Portable compatibility fixtures — first integratable output

The [shared fixture JSON](../../fixtures/shared-citation-compatibility.json) carries 24 synthetic cases with explicit current expectations. It records the 0.6.2 source baseline and reviewed draft proposal separately. The [small verification adapter](../../scripts/check-shared-citation-fixtures.mjs) checks the same data against source APIs and copied compiler/tools bundles:

```sh
node scripts/check-shared-citation-fixtures.mjs
```

Local result: **PASS**, 24 cases × 2 adapters = 48 runs, Node 22.24.0. Cases cover optional/quoted/grouped fields, preserving separators and unknown source fields during cue edits, explicit local IDs, code/HTML-comment exclusion, exact UTF-16 edits after an astral character, single-newline/blank-line baseline, unfinished quotes, supported quoted nesting versus unsupported unquoted nesting, and private-comment omission from text/HTML/Markdown results. Annotation is checked for second-pass stability.

Draft can consume the JSON through its own adapter; the source runner is a reference, not a required dependency. `pendingDecisions` lists the proposed host collision policy, new-writer convention, structural-ID policy, blank-line boundary and balanced nesting without executable future expectations. A passed baseline does not approve those proposals. [Draft independently ran all 24 cases against its vendored0.6.2 bundles](https://github.com/randal-cox/draft.inator/pull/132#issuecomment-8104375816) at `fbacfc571cbc513354364470f71e462d9dc7f555`, with its own adapter. This is adopter verification of the bundle baseline/exchange format, not approval of the proposed grammar or completion of stage1. Draft's own block had two real differences: malformed unfinished quotes can be rewritten, and quoted nested tags cannot be opened in the form. Two other differences only add the block-owned cue; three cases are compiler-only. Draft reports those block fixes merged in PR184, and the current pinned block rehearsal below verifies them. The original historical receipt remains unchanged. Blank-line compatibility remains a Cite implementation/migration decision after the shared grammar decision.

## Stage 2 readiness observations

Randal selected **docs.inator first** and authorized direct coordination with its Codex owner. Reinspection at Docs `5003e44` supersedes the earlier scaffold-only observation: the Explorer and universal project Metadata & settings are committed, verified and integrated locally. Its next slice is project-scoped document/navigation support; real manuscript source selection remains pending with the author. The existing Commons revision store and contributor facilities remain reuse points, not evidence of a manuscript attachment store or an end-to-end source review service. No private manuscript, history or supplied PDF is authorized as development or model input.

CMS is at `42be218` locally: early content/sign-in/group/gate work with a local simulator. Its README still describes it as unreleased. No storage implementation or cross-project change is authorized by this readiness observation.

Agree current save/revision/asset/comment/actor hooks with draft and Docs before adding host fields. The first material fixture is a synthetic paper plus supplement with stable material IDs, roles, exact file revisions, useful labels, media types and authorized host references. No new author notation is needed to rehearse a host-supplied manifest.

The [material contract rehearsal](materials-contract.md) now provides the proposed field/API shape, synthetic files, source tests and actual Commons-primitive browser evidence. It remains separate from docs/CMS/draft product integration.

The [review-record/editor rehearsal](evidence-review-contract.md) now provides revision-bound records, per-use coverage and fresh signoff applicability, exercised through actual draft and Commons adapters with a prepared fixture provider. Real inference, all-paragraph completeness and actual application integration remain distinct unfinished gates.

## Shared coordination records

| Stage | Draft record | Current state |
| --- | --- | --- |
| Tag language | [PR132 compatibility review](https://github.com/randal-cox/draft.inator/pull/132#issuecomment-8097737371) | Draft independently passed24 vendored-bundle cases; exchange format accepted. Block differences reported; grammar decisions and committed adopter cases pending. |
| Materials | [Issue180](https://github.com/randal-cox/draft.inator/issues/180) | Draft code review confirms existing save/Tools seam and proposed field shape; no adopter execution of the material rehearsal. Storage/format decisions received; integration pending. |
| Claim checking | [Issue181](https://github.com/randal-cox/draft.inator/issues/181) | Draft code review supports separate records/host ownership; no adopter execution of the review rehearsal. After1.0 planning only; claim anchors/public APIs not yet bound. |

### Docs coordination

Guidance was requested directly in Docs Codex thread `01a23c2a-0b9a-7f23-a72e-0dfe27870771`, dispatched as turn `01a2b3d8-68d8-7a23-8cd9-df3bfc6998cf`. The request supplies cite `5fdf4d5` and asks for the current document/file-revision/binding entry point, draft/save hooks, fit with the navigator slice, owner split and smallest synthetic adoption test. Docs owns its application schema and single revision authority. Guidance has since arrived: canonical project `content.items`, one Commons catalog revision authority, per-document body revisions separate from metadata, and a first-class project bibliography spanning cited and uncited library works. Cite returned bounded code/API guidance using synthetic documents only. This is coordination, not executed Docs material/review integration.

## Owner decisions and pin correction

[Draft's material review](https://github.com/randal-cox/draft.inator/issues/180#issuecomment-8104375428) and [assessment review](https://github.com/randal-cox/draft.inator/issues/181#issuecomment-8104375636) were read in full. They confirm `flush()`/`text`, host Save and Tools as current seams. Versions store text, not files/bindings/review envelopes. The command registry remains internal; comments are editable discussion, not assessment or responsibility records.

The prior editor rehearsal used `d1605f2` from the **unmerged Google Docs import PR162**, not draft main. It proves that exact fixture only. Draft inspected compatibility of its used hooks against main `fbacfc5`, but did not run Cite's Node or browser tests. A later main pin must include Revert as an ordinary text change that invalidates unsaved/current review state; no main/adopter rehearsal is claimed yet.

[Draft records Randal's decisions](https://github.com/randal-cox/draft.inator/issues/181#issuecomment-8104517633): host-owned bindings/review records remain outside page text; host revision is authoritative; no chosen material in a cite marker now; an additive materials interface is approved in principle around the shared resource picker; id-paired claim anchors are preferred and still being scoped through PR132. **Claim checking is after draft1.0. Keep rehearsals synthetic and do not bind public contracts yet.** This supersedes any implication that real inference is the immediate next task.

For per-document staged bindings, draft recommends retaining work-targeted bindings only when the saved text still cites that work. This must not delete project-library records or immutable files merely because one document stops citing them: uncited project-library entries are explicitly required by Docs' newer bibliography priority. Agree that distinction with the host before implementation. Keep target.recordId as the bare canonical cache work ID; marker spelling is not a second identity.

## Other correspondence

- [Launcher offer183](https://github.com/randal-cox/draft.inator/issues/183#issuecomment-8104520832): draft agrees with isolated previews but needs a complete vendored/pinned dependency-free distribution, not an npm runtime dependency. Candidate `adca479` was handed to Commons; review/versioned distribution and product adoption remain separate. Cite has not adopted it yet.
- [Masthead.inator](https://github.com/randal-cox/masthead.inator) now owns the plain-file shared website kit extracted from draft's [site work223](https://github.com/randal-cox/draft.inator/pull/223). Its [guide](https://github.com/randal-cox/masthead.inator/blob/main/kit/README.md) defines shared masthead/footer, generated How to cite/License/Built with pages, gallery/docs layouts and checkSite. This is a candidate for Cite's learning website, separate from the reader component and Commons app shell. Reviewed as a proposal; no kit copied, layout replaced, new artwork, or site deployment performed.

## Current checkpoint

- **Completed locally:** initial code-backed tag compatibility review, bounded three-stage execution plan and 24-case portable fixture set (48 source/copied-adapter runs PASS), plus the experimental material contract and Commons-primitive host rehearsal (451 unit tests and dedicated Chromium PASS); review records and an actual-draft/Commons fixture loop are now verified as well (475 total unit tests run serially,24 review/input tests on both Node versions, nine-case browser rehearsal PASS). Explicit model-input projection and exact claim/input provenance are now locally verified; host authorization/redaction remains host work.
- **Partner evidence received:**24 fixture cases verified by draft's vendored bundles; material/review hooks and fields reviewed by source inspection only. Do not label the unexecuted rehearsals adopter-verified.
- **Next bounded work:** shared-language decisions and Docs' project-bibliography/material seam, following owner guidance. Claim checking stays after1.0 planning with synthetic fixtures; no new public review API, real provider, manuscript migration or live activation follows from this catch-up.
- **Maintainer decision before incompatible implementation:** whether canonical pipes are a new-writing convention while existing optional-pipe/custom-keyword behavior remains supported, or a deliberate migration target. The present recommendation preserves existing readers and ordinary edits.

## Current loop and owner update

The [bounded outstanding-work queue](cite-work-loop.md) owns current execution after Randal resumed the loop. Agent Mail reply `mail-e6fc4932-57ea-4eb6-9981-457bf13832dd` confirms Draft PR184 fixed unfinished quotes and quoted nested values on main (not a Draft release). Cite independently tested the exact `935f0403649b03fb655d8147a3fd475099617658` block in a VM with synthetic works: malformed input stays unchanged, quoted nested text survives with its generated cue, a later valid marker remains actionable, and second passes are stable. This is block-code verification, not application or adopter release acceptance.

The fixture now includes additive `ownerDecisions` and `draftBlock` fields, leaving all 24 Cite 0.6.2 baseline expectations intact. To reproduce:

```sh
# Obtain the block at the declared Draft commit, without private application data.
CITE_DRAFT_BLOCK=/path/to/that/citation.js node scripts/check-shared-citation-fixtures.mjs
```

The runner rejects bytes that differ from the declared SHA-256, then runs the existing 48 source/copied checks plus 3 owner-block cases. Current result: PASS on Node 22.24.0. No Draft package/runtime dependency or public grammar change is introduced. The optional block check is explicitly reported as not run when no path is supplied.

Randal’s accepted [Draft grammar decisions](https://github.com/randal-cox/draft.inator/blob/935f040/docs/tag-language.md#7-decisions) supersede the earlier pending-proposal description: pipes are canonical, blank lines terminate shared tags, actual host legacy spellings remain readable through 0.x, and plain saves do not rewrite. Cite’s current parser behavior is preserved; broad keyword rejection, structural local-ID changes and balanced unquoted nesting remain suggestions, not approved implementation. Draft reports its next planned release is 0.7 and no 1.0 schedule, so later claim checking must not acquire an inferred date.

### Canonical writer boundary

The additive `writerCases` verify that an annotation adding a new cue and an importer creating a reviewed marker already emit canonical pipes. Both source and copied importer/tools adapters pass these two cases (four runs), while the original24-case baseline still verifies legacy reads and separator-preserving owned-field edits. No runtime change or automatic source migration is introduced. `formatRecordId` writes an identifier only, not options, so an option-separator requirement does not apply to that function. Reserved-keyword rejection, structural-ID spelling, blank-line parser behavior and unquoted nesting remain separate compatibility/migration decisions; this evidence does not implement them.
