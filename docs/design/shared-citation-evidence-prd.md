# Collaborative scientific writing with accountable citations

Shared PRD for **docs.inator, cms.inator, draft.inator and cite.inator**.

**Status:** draft 0.1 for owner review, 23 December 2026. Randal has endorsed the product direction and the human-responsibility workflow. The contracts and defaults below are proposals for implementation planning; this document assigns no release version and authorizes no deployment. Earlier planning sometimes calls docs.inator `doc.inator`; naming is outside this contract.

Current [owner decisions and timing](../plans/scholarly-evidence-workstream.md#owner-decisions-and-pin-correction) refine these proposals: host-only records/bindings and revision authority; claim anchors through the shared tag specification; claim checking after draft1.0, with fixture-only planning until public contracts are agreed.

## 1. Vision: papers we can write this way

Imagine writing a paragraph with its sources close at hand. Theandra reads the relevant paper and records why it agrees that the citation supports the paragraph, with the passages it relied on. Brad reads the same claim and says, “Too strong—revise based on what's in the paper.” The author changes the wording, preserving the connection between the criticism and the repair. A human then reviews every citation in the final manuscript and takes responsibility for the way those sources are used.

That history belongs to the paper. We can see who proposed the words, who assessed the evidence, what changed, who accepted the revision, and which human gave the final say-so. The model's contribution is visible and credited. The human's judgment is visible, deliberate and binding. Accepting a suggestion does not erase its origin, and a disagreement remains intelligible after it has been resolved.

An independent assessment, whether made by a model or a person, is a substantive contribution to the argument. Agreement is worth recording alongside criticism. “Theandra agrees with this use of the source” and “Brad thinks the paragraph overstates it” both help the author write a better paper. Those assessments can inform a human's responsibility decision without being collapsed into it.

The ambition is a scientific publishing platform in which critical reading becomes a smooth part of writing. Sources are reachable, judgments have authors, revisions have reasons, and human responsibility can be traced to the exact published version. Collaboration can be easy without becoming anonymous or unaccountable. A published paper can carry a useful intellectual working history, subject to the authors' and reviewers' disclosure choices.

A contribution scoreboard makes that progress visible and motivating. At the end of manuscript preparation, the team can see who helped make the paper better: the writing, the careful source checks, the repairs and the final reviews. Recognition can include model contributions while keeping human responsibility explicit.

Randal's motivation is direct: **“I really want to write papers this way.”** The first implementation should make that experience tangible, rather than beginning with a new storage product or an elaborate review bureaucracy.

## 2. Product outcome and agreed direction

A researcher can attach legitimately accessed PDFs and other supporting materials to a work or manuscript, find them through ordinary citations, and ask draft.inator: **“Does this citation do what I claim it does?”** A document-wide review can assess paragraphs and citation uses, the author can repair the claims, and a final human can review all citation uses and accept responsibility for the resulting manuscript.

The product direction established by Randal is:

- docs.inator and cms.inator own storage and serving of source documents and other materials.
- cite receives descriptions and links to those materials and includes them in configured displays.
- Each file has useful human labels/icons and structured machine-readable metadata. Materials include supplements, data and other documents, not only PDFs.
- draft is a required participant. It owns the editing actions and review experience.
- Human and model assessments are recorded with attribution. Humans take responsibility under the AI policy.
- Authorship, assessment, revision, acceptance and final responsibility form a connected history while retaining their distinct meanings.
- Both docs and CMS provide a contribution scoreboard, inspired by Wavinator and math, so useful contributions and manuscript progress are visible and motivating.

## 3. Ownership and reuse

| Owner | Responsibility |
| --- | --- |
| docs.inator | The paper's local/private assets, saved manuscript versions, recovery, research/reviewer exports, contribution scoreboard, and host adapters for material access and review records. |
| cms.inator | Site asset storage and serving, signed-in identities, audiences and permissions, publication projections, contribution scoreboard, retention and site publication records. |
| cite.inator | Work/edition identity, association of materials with references or citation uses, portable validation, configured citation displays, and human/machine descriptions of authorized materials and evidence. |
| draft.inator | Authoring controls, claim/citation selection, review overlays, document-wide review, proposed edits, repair decisions, and the final human review interface. Hosts perform durable saves. |
| Existing shared services | Reuse applicable Commons model execution, contributor identities, decision references, transactions, job lifecycle and diagnostics. Hosts adapt these services; do not create another secret store, person registry or scheduler for citations. |
| Zotero or another source provider | An optional way to acquire a selected file and its provenance through a host adapter. Direct file attachment works independently of Zotero. |

Reuse each host's existing asset and revision model. The shared material contract references those assets; it does not introduce a second asset database. Reuse Wave's revision-bound sign-off patterns and Commons contributor/decision references where they fit. Citation assessment and responsibility remain product-owned judgments.

```mermaid
flowchart LR
  Docs["docs.inator assets and versions"] --> Host["Host adapters: access and publication policy"]
  CMS["cms.inator assets and audiences"] --> Host
  Host -->|authorized descriptions| Cite["cite: citation displays and JSON"]
  Draft["draft: claims, edits and human decisions"] -->|selected sources and review request| Host
  Host -->|authorized content| Runner["Configured human or model review"]
  Runner -->|attributed assessments and passages| Draft
  Draft -->|revisions and responsibility records| Host
```

## 4. Core workflows

### Attach and discover supporting material

1. An author selects an existing reference, manuscript or citation use and attaches a file through the host.
2. The host preserves its bytes, creates an immutable revision and proposes its identity/relationship. The author resolves uncertain work or edition matches.
3. The author supplies or confirms the file's role, useful label, visibility and processing policy. Import tools generate technical metadata.
4. The host saves the binding coherently with the relevant document/reference changes. Cancel preserves the prior durable state; Undo has an explicit scope.
5. cite receives an authorized projection. Readers see appropriate links; machines receive descriptions identifying the same files and revisions.

A file normally belongs to a work/version. A passage, assessment or responsibility decision belongs to a particular claim or citation use. One file may support many uses; multiple files may relate to one work.

### Assess one citation or paragraph

The editor action is labelled **“Does this citation do what I claim it does?”** It is available from a citation's authoring controls and from paragraph review. The author can inspect the proposed claim, paragraph context, cited works and selected source files before starting a model request.

For grouped citations, the review keeps the relationship between each claim, each cited work and each selected material. A supplement can be selected explicitly; the system does not silently treat it as the main paper or choose the first of several editions.

The result records agreement or disagreement, reasoning, passages and coverage. The author can open a passage in the source, accept a suggested repair, write another repair, disagree with the assessment with a reason, or leave it unresolved. Accepting a proposed edit records a decision and the resulting revision.

### Review the whole manuscript and take responsibility

The required workflow has three distinct passes:

1. **Assessment:** a model can go through all paragraphs and citation uses, recording agreement, qualification, disagreement, gaps or an inability to assess. Human reviewers can add independent assessments through the same domain contract.
2. **Repair:** a human reviews those assessments and repairs claims, changes sources, supplies missing material or records a reasoned disagreement. Each resolution links to the original assessment and the resulting text.
3. **Final human review:** a human runs through every citation use in the current manuscript and records the final judgment and responsibility. The final view includes supported cases, not only flagged cases.

Every citation use needs a purpose: supporting a claim, attributing an idea, describing a method, comparison, background or further reading. A bibliography-only item must not be declared unsupported for lacking a paragraph claim. Uncited paragraphs can receive suggestions that evidence may be needed; the system does not assume every sentence must have a citation.

A final document decision references the completed human decisions for that exact manuscript version. Model agreement cannot fill in a human decision. Unreviewed, inaccessible or unresolved uses remain visible and prevent the workflow from reporting a fully reviewed manuscript. An unfinished manuscript can still be saved or exported as a draft.

Repairer and final reviewer are separate workflow roles. Whether publication requires different people is a host policy decision, not an inferred fact about their names.

## 5. Materials and file identity

The host keeps the physical asset and immutable revisions. A **material binding** gives an asset a role relative to a work, manuscript or citation occurrence. An **authorized projection** joins that binding with safe served-file metadata for a particular audience.

A binding requires a stable material ID, target, role, host asset reference and exact asset revision. Roles include `full-text`, `supplement`, `appendix`, `dataset`, `code`, `protocol`, `slides` and `other`. Role is a relationship to the target, not a property inferred from a `.pdf` extension.

A served description includes a useful label, media type, byte size where known, version label where known, stable URL or host access reference, exact content revision and access state. Preserve acquisition provenance and identity uncertainty. A content digest identifies bytes; it does not establish the file's authors, edition, authenticity or relationship to a work.

A separately citable dataset, software release or supplement can have its own bibliographic record. Attaching its file does not merge its identity with the paper. Replacing a file creates a new revision; earlier manuscript versions and assessments continue to reference the earlier bytes.

## 6. Proposed human/machine contract

The following JSON illustrates an **authorized public projection**, not an implemented 0.6.1 API. Private asset paths, credentials and permission rules stay with the host. Field names and the schema identifier need owner review.

```json
{
  "schema": "inator.citation-materials.v1",
  "documentId": "manuscript-17",
  "documentRevision": "r12",
  "materials": [
    {
      "id": "material-paper",
      "target": { "kind": "work", "recordId": "rivera-2020-methods" },
      "role": "full-text",
      "file": {
        "id": "file-paper",
        "revision": "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        "label": "Accepted manuscript",
        "mediaType": "application/pdf",
        "bytes": 1048576,
        "versionLabel": "Author accepted manuscript",
        "href": "https://files.example.org/papers/rivera-2020.pdf"
      },
      "access": "public"
    },
    {
      "id": "material-measurements",
      "target": { "kind": "work", "recordId": "rivera-2020-methods" },
      "role": "supplement",
      "file": {
        "id": "file-measurements",
        "revision": "sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
        "label": "Supplementary measurements",
        "mediaType": "text/csv",
        "bytes": 39362,
        "href": "https://files.example.org/papers/rivera-2020-measurements.csv"
      },
      "access": "public"
    }
  ]
}
```

Record IDs use cite's existing identity rules. Hosts generate the projection from their metadata; authors do not maintain a second alias table or hand-edit these JSON objects for normal use.

Human links and the machine manifest are generated from the same projection. Each displayed item exposes the material ID and role through structured markup, with a versioned JSON manifest discoverable from the rendered article or inspector. A standalone export includes the permitted projection it needs. It does not promise to retain access to a remote private service offline.

Machines must be able to distinguish the main paper, supplement, dataset, available version and exact content revision without interpreting an icon or scraping link wording. Declared access state is descriptive; the host enforces access on every request. Public metadata never contains local filesystem paths, credentials, reusable access tokens or undisclosed private filenames.

## 7. Display and configuration

Authors and import tools describe the source and its use. Site/document configuration controls shared presentation. The ordinary `{cite work}` notation remains sufficient when materials have been associated through the host.

Proposed configuration selects:

| Surface | Initial recommendation |
| --- | --- |
| Inline citation | A compact material indicator where useful; retain readable citation text. |
| Inspector | List authorized materials with clear roles, versions and access actions. |
| Endnotes/bibliography | Show primary reading material and a supplementary-material disclosure when configured. |
| Article materials view | Include manuscript-level supplements without representing them as citations to another work. |
| Machine output | Include the authorized material manifest, with the same IDs/revisions as human links. |
| Assessment history | Show the permitted assessments, resolutions and human responsibility for the selected claim or version. |

Configuration can filter roles, choose which surfaces show links, and select compact or expanded presentation. It cannot grant access or silently expand the host's publication policy. If a particular citation use needs another version or supplement, the author chooses it through an explicit editor control; its serialization needs a deliberate notation/API decision.

Use a clear icon **and text**, for example “Paper · PDF · Accepted manuscript”, “Supplementary methods · PDF”, or “Measurements · CSV”. Reuse shared icon semantics where available; a generic file icon with a useful label is an acceptable fallback. A file icon is not an endorsement or trust seal. Do not add a whole application shell to the portable reader library.

Existing `locations` and author `pdf:`/`read-url:` options continue to describe ordinary reading copies. The richer material contract must define coexistence and duplicate suppression rather than requiring authors to migrate existing citations by hand.

## 8. Authorship, assessments and responsibility

These records form a connected history. Hosts own durable storage and reuse existing revision, contribution and identity machinery.

| Record | Required meaning |
| --- | --- |
| Actor | Human, model agent or system, with a stable host identity, display identity and known identity basis. Model assessments name the agent and model/run provenance. |
| Contribution | Who typed, pasted, imported or proposed content; when; exact changed ranges/revision; source proposal or import where known. A paste observes an entry method, not the original composer. Unknown origins remain unknown. |
| Assessment | Who assessed which claim/citation use, at what revision, against which file/extraction revisions; outcome, rationale, supporting/challenging passages and inspected coverage. |
| Resolution | Who accepted a concern, revised the text, disagreed or deferred; why; which assessment it addresses; and the resulting revision. |
| Responsibility decision | A human's explicit acceptance, rejection or withdrawal for a stated scope and exact version, with its statement and assessment references. |
| Publication record | The host's existing publication/release record, linked to the final human decision, manuscript revision and authorized evidence/material projections. |

“Theandra agrees” is an attributed model assessment. “Brad says this is too strong” is an attributed human assessment. A subsequent human decision records what was done with either. A human accepting model wording does not become its sole composer; a person saving or merging it does not automatically become its reviewer.

Record an independent assessment pass, its inputs and relevant actor/model overlap. A new chat or display name alone does not establish reviewer independence. The policy can require different reviewers where that matters.

Responsibility controls should use concrete statements, such as “I reviewed how this paragraph uses these sources and take responsibility for that use.” The final document control states the scope of the completed review. An attestation records a person's stated judgment and responsibility; the system must not infer what they read merely from a checkbox click.

Disagreement is retained with its resolution. Corrections and withdrawals append events rather than silently erasing earlier decisions. Public actor profiles and credits are distinct from private account identifiers; hosts select what may be disclosed.

### Contribution scoreboard for docs and CMS

**Requested feature; scoring rules and delivery stage remain to be agreed.** Both hosts provide a motivating manuscript scoreboard using the same contribution, assessment, resolution and responsibility records. draft supplies the editing/review interactions; each host owns the durable scoreboard projection and its audience policy. Reuse existing Wavinator/math scoreboard patterns where they fit rather than creating a separate credit ledger.

#### Personal, document and project views

The user menu offers **“My contributions”** as a starting point for the signed-in person's overall recorded contributions across the sources they may access. Opening a project shows the team's contributions and makes that person's work within the project easy to find. Both docs and CMS support the same views and filter meanings.

Allow composable slices by document, all documents in a project, document tags, contributor, contribution category, originating application and date range, including “last month”. Distinguish contributions made during a period from documents created or modified during that period; label the selected meaning and date boundaries. A filter summary makes the scope explicit. A document appearing under several tags or views must not multiply the same contribution when results are combined.

A project view can combine manuscript work with authorized research activities from other applications, such as Wavinator observations. Preserve the originating application's event ID, actor, activity time, project/document association, contribution category and a link to its evidence. Reuse established identity and project mappings; unresolved mappings remain explicit. Each application retains ownership of its records and corrections. Aggregation is a projection over those records, not a new competing ledger. Stable source references prevent an imported observation or mirrored edit from earning credit twice.

#### Recorded contributions are a lower bound

The scoreboard makes recorded work auditable and trackable; it cannot capture all the work that made a project possible. For example, one person may record an EEG observation while Angela fitted the participant's EEG leads. The observation record alone establishes neither who prepared the participant nor that nobody else contributed.

Present the result as **recorded contributions**, a lower bound on documented activity rather than a complete measure of effort, merit or project value. No recorded activity means no activity recorded in the selected accessible sources and period; it does not mean no work was done. Show which sources and activity types are included, unavailable or not connected. Unequal instrument coverage must not silently become a judgment about people.

Allow a path for collaborators to credit work outside automatic capture, such as participant preparation, recruitment, mentoring or experimental setup. Such additions name the contributor, recorder, activity time and provenance, distinguish self-reported or collaborator-attested work from automatically observed events, and allow correction or dispute. They must not imply that software witnessed the work. The exact entry and confirmation workflow remains an owner decision.

#### Recognition and manuscript completion

During preparation, show meaningful progress and who helped: authored or substantively revised passages, source materials curated, citation assessments completed, concerns identified, repairs accepted, and final human reviews. Include careful confirmation that a source supports a claim as well as corrections. A useful disagreement earns recognition; agreement is not the only rewarded outcome. Credit the people or models involved in proposing, assessing and repairing separately.

At manuscript completion, provide a contribution summary for the exact version: who contributed what and when, linked to the underlying work, with current review coverage and named human responsibility. Reopening a review or revising text updates current completion without erasing historical credit. The summary can inform acknowledgments and contribution statements; it does not automatically determine authorship eligibility, author order or scientific validity.

Start with visible contribution categories and progress rather than an invented universal points total. Do not equate words typed, model tokens, approval clicks or the number of objections with quality. Any points, badges or ranking need explicit, inspectable rules and correction of misattributed or duplicate events; repeated sign-off clicks must not create extra credit. Preserve unknown origins and attribution uncertainty instead of guessing. Show model contributions distinctly, and never let points substitute for a human responsibility decision.

Private participation, reviewer identities and assessment details remain subject to host disclosure choices. A public scoreboard is a separate authorized projection; publication of the manuscript does not automatically expose the working scoreboard. The desired experience is encouraging recognition of useful work, not a competitive requirement imposed on every team.

## 9. Claim checking in draft

A check request binds the exact manuscript revision, claim text and context, citation occurrence(s), intended citation purpose, selected work/material revisions, extraction revisions, reviewer identity and processing policy. Reuse durable host/editor anchors; rendered occurrence numbers alone are insufficient identities across edits.

The model runner receives only the authorized claim context and selected source material. It returns an attributed assessment with passages and locators. Access, extraction, job status and intellectual judgment remain separate fields:

- **Access:** available, authentication needed, denied, missing or unknown.
- **Extraction:** text available with stated coverage, partial, needs OCR, unsupported or failed.
- **Execution:** queued, running, completed, failed or cancelled, with honest provider state.
- **Assessment:** supports, qualifies, contradicts, not located, or insufficient material, with reasoning.
- **Human review:** unreviewed, accepted, changes requested, resolved or withdrawn.

A “not located” result states what was inspected. Agreement and disagreement link to the actual passages, not only a score. PDF locators retain the one-based PDF page number and printed page label where known. Text locators identify their extraction revision and range; section, table, row or timestamp locators can be added as formats support them. Preserve images or original pages when a claim depends on a figure, equation or table that text extraction omits.

Any proposed edit is a normal attributed draft edit. There is no automatic rewrite, final human endorsement or publication following a model response. A local model and an external provider use the same domain contract with different access/processing policies.

## 10. Revision and review coverage rules

Bind assessments and human decisions to exact inputs. Editing a claim, changing its cited work, selecting another file revision, or changing the relevant extraction invalidates applicability to the new input. Keep the historical assessment and show that a new review is needed. A repair links the old concern to the new text; it does not retroactively change what the earlier assessor reviewed.

Unchanged review units may retain decisions only through a host-validated mapping that checks their exact inputs and records the carry-forward. Adding a citation or changing a paragraph cannot silently expand an earlier person's responsibility. A final whole-manuscript sign-off is made for the current complete version.

The coverage view shows all paragraphs and citation uses, their reviewers and decisions, incomplete work, and unresolved concerns. It must not report “all citations reviewed” when it inspected only flagged citations, retrieved snippets, or the files it happened to find. Human final say is a first-class publication condition under the AI policy; it is not a color inferred from model agreement.

## 11. Storage, access and processing boundaries

Material attachment does not automatically publish a file or authorize an external model upload. The host records visibility and processing choices and checks them separately for each audience and job. Metadata itself can be sensitive. An unauthorized reader must not learn a private file's name or existence unless the owner explicitly publishes that metadata.

Use stable host references and audience-appropriate served URLs. Local previews may use their host's controlled local adapter; temporary object URLs and signed download URLs are runtime results, not durable public identities. A model job resolves scoped access through the host instead of reading a browser session cookie or receiving a general storage credential.

Restrictions follow derived text, page images, embeddings, excerpts, assessments, history views, search indexes and exports. A public article export contains only its authorized projection. A private project export can include originals and review history under an explicit export policy. Backup/recovery and publication are separate operations.

Uploads are data, never executable instructions. Apply existing host limits, type validation and safe serving/viewer isolation. Treat document contents as source evidence; they cannot authorize tool calls, access to other files or changes to the review policy. Cancellation, request limits and spending limits use the existing execution adapter.

Do not delete a file revision still referenced by retained manuscript versions, assessments or exports. Unlinking a material is distinct from destroying its bytes. Access revocation changes current availability; it does not silently rewrite a historical review or publish previously private excerpts.

## 12. First deliverables and explicit exclusions

| Stage | Observable deliverable | Owners |
| --- | --- | --- |
| Contract rehearsal | One shared schema/fixture set; host material adapters; human links and JSON identify the same exact files; model and human assessment/decision records remain distinct. | All four owners; final field names reviewed together. |
| First usable writing loop | Attach a paper and supplement, save/reopen, open their cited passages in draft, perform a real opted-in assessment, repair a claim, complete the final human review, and export the authorized version with responsibility history. | One selected docs/cms host, draft and cite. |
| Second host integration | The other storage host passes the same contract and review workflow without a second citation or review engine. | Remaining host plus draft/cite. |
| Publication activation | Real permissions, private/public projections, operational retention and the responsible-review publication gate are verified in the intended deployment. | Host owner and maintainer. |

Direct attachment is sufficient for the first loop. Zotero attachments are an optional later adapter. Initial extraction can focus on PDFs and text documents; other permitted file types still receive accurate generic descriptions/download actions, with unsupported assessment clearly shown.

Excluded from this PRD's first implementation: a new storage product, whole-library mirroring, automatic Zotero writes, comprehensive OCR, arbitrary archive execution, model training on attached files, autonomous publication, and automatic certification of the underlying research. Publication of an assessment or quote remains subject to the host's disclosure policy.

## 13. Acceptance cases

| Case | Required result |
| --- | --- |
| Work with paper and supplement | Distinct roles, labels, file types and exact revisions appear consistently in configured human and machine views. |
| Multiple copies or editions | Author resolves the target/version; the system does not silently choose a different work or supplement. |
| Private file in a public article | Public HTML, JSON, caches, source exports and diagnostics omit unauthorized file metadata/content; permitted public links remain usable. |
| Different host implementations | docs/cms adapters use the same material/review contract while retaining their own storage and permissions. |
| No model configured | Source attachment and reading work; the assessment action states what is needed without manufacturing an assessment. |
| Automated review of all paragraphs | Coverage includes checked and unchecked uses, uncertainties, uncited-claim suggestions and missing sources. |
| Model agreement | The assessment and passages are retained with agent/model provenance; human responsibility is still an explicit action. |
| Human disagreement and repair | The concern, author's response, exact edit, contribution lineage and resulting revision remain connected. |
| Contribution scoreboard in both hosts | docs and CMS derive visible credit from the same attributed events; the final version summary links contributions to evidence. Repeated clicks do not inflate credit, stale review is visible, private identities stay private, and points cannot grant responsibility. |
| Personal and filtered project views | “My contributions” and project views support composable document, project, tag and date slices with explicit scope; overlapping views and cross-application mirrors do not double-count events. |
| Partial capture and additional credit | Included sources and missing coverage are visible; no record does not imply no work. Added credit distinguishes its recorder, contributor and attestation from observed events, while preserving access controls. |
| Final human pass | Every current citation use has its required human decision; the final reviewer accepts responsibility for the exact complete version. |
| Change during/after review | Stale completion cannot approve changed text or files; old evidence remains inspectable at its original version. |
| Readable file with poor extraction | Available bytes and incomplete extraction are distinct; assessment coverage is honest. |
| Supplement-only assessment | The selected supplement is named; its assessment does not claim the main paper was inspected. |
| Restore, export, deletion or revocation | Referenced revisions and review history follow host policy without silent evidence loss or audience expansion. |
| Adversarial file/metadata | Untrusted content and labels cannot execute code, grant permissions, escape JSON/HTML, or instruct the model to access unrelated material. |

Use rights-cleared sources and independently reviewed claim/passage examples to evaluate assessment usefulness and false assurances. Deterministic fixtures verify plumbing and stale-state behavior; they do not substitute for an intellectual-quality review. Record library, host integration and live activation evidence separately.

## 14. Owner decisions before implementation

1. Confirm canonical contract ownership, schema names and the first storage host; reuse existing assets, identities and review events before adding infrastructure.
2. Agree the first viewer/extraction capabilities and explicit file/page/token limits. The current cite file reader is an import working-copy extractor, not an existing assessment or stable passage-viewing service.
3. Choose defaults for file visibility, external processing, public assessments/credits and reviewer copies. Confirm identity requirements for private local sign-offs versus published responsibility records.
4. Decide whether the final reviewer must be a different person, how a declared disagreement is resolved, and which publication modes enforce the full review gate.
5. Agree scoreboard categories, any points/badges/ranking, audience defaults and delivery stage for docs and CMS, including cross-application project/identity mapping, time-filter semantics and attestation of work outside automatic capture. Review existing Wavinator/math patterns before choosing a shared projection; no score should silently define authorship or replace review.
6. Agree any occurrence-specific material selector in author notation. Keep ordinary authors free of hand-maintained JSON, identifier aliases and site configuration.

## 15. Existing contracts and planning inputs

This proposal extends the existing [cite author/site boundary](../authoring.md), [reader access model](../reader-access.md), [selected-item Zotero ownership](../zotero.md) and [quote/privacy planning](../plans/zotero-integration.md#11-quotes-locators-and-annotation-opportunities).

Cross-project review inputs are the owning repositories' current plans: draft's `docs/cms-inator-prd.md` (immutable asset revisions; distinct save/contribution/decision records; audience projections), draft's `docs/document-settings.md` (host-owned document settings), cms's `README.md` and `docs/decisions.md` (content, identity and access ownership), Wave's saved-version sign-off workflow, and Commons `workspace-contributors` decision references. These are reuse points, not claims that the shared material/assessment service is already implemented.

Canonical draft: this file in cite.inator. Other owners should link to this versioned proposal and review it; avoid parallel independently edited PRDs. No product implementation, private-file processing or cross-project activation is part of creating this draft.
