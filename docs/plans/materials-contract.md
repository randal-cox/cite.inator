# Source-material contract rehearsal

**Status: experimental implementation for owner review, unreleased.** This is stage2 of the [scholarly evidence workstream](scholarly-evidence-workstream.md), coordinated in [draft180](https://github.com/randal-cox/draft.inator/issues/180). The [shared PRD](../design/shared-citation-evidence-prd.md) remains authoritative for product requirements. Field names and integration hooks remain proposed; there is no new package export, browser bundle or activated reader surface.

## What is usable now

The isolated [materials module](../../src/materials.mjs) implements an `inator.citation-materials.v1` proposal. It imports no storage, network, identity or model-execution service. It leaves citation notation and existing compiler/import/reader behavior unchanged.

| Function | Contract |
| --- | --- |
| `normalizeMaterialManifest(manifest, { knownRecordIds? })` | Validate an already-authorized projection and return only portable fields. Optional `knownRecordIds` is a Set from the host's reference cache; it checks work targets, not authenticity. |
| `projectMaterialManifest({ documentId, documentRevision, bindings, describeFile }, { knownRecordIds? })` | Snapshot the selected bindings, ask the host for each exact `{id, revision}`, omit a `null` response, and reject a description that identifies another asset/revision. |
| `createMaterialView(manifest, { recordId?, roles? })` | Return `{manifest, html, json}` for one filtered authorized view. Human links and JSON identify the same material IDs, file IDs and revisions. |

A binding has `{id, target, role, asset:{id,revision}}`. The host callback returns `null` when metadata must not be disclosed, or `{file, access}`. A file has `{id, revision, label, mediaType, href, bytes?, versionLabel?}`. Targets are `{kind:'work', recordId}` or `{kind:'document'}` within the enclosing document. Per-citation selection can reference material IDs in a later review request; no occurrence-specific author syntax is introduced here.

Roles are `full-text`, `supplement`, `appendix`, `dataset`, `code`, `protocol`, `slides` and `other`. Access is descriptive `public` or `restricted`; a restricted link is only provided after the host has authorized disclosure to its recipient. Role/work filters cannot authorize anything. IDs and revisions must already be exact bounded strings; they are not trimmed or guessed. The prototype caps a manifest at256 materials; host file/byte/processing limits remain separate policy.

Only credential-free HTTPS or same-origin root-relative URLs are accepted. A root-relative URL is checked after normalization so it cannot become a protocol-relative external address. Exporting to another origin requires the host to supply appropriate durable absolute URLs. Temporary signed addresses, credentials, filesystem paths and private filenames must not be placed in a public descriptor. The module cannot infer whether an arbitrary query parameter is a reusable credential: URL authorization and disclosure remain host responsibilities.

Unknown source/host fields are not copied into the portable projection. Labels are escaped in HTML and JSON is escaped for an application/json script context. `json` is data, not a script to execute. View links carry role/file/revision attributes and a decorative file icon plus useful text; no assessment/support claim is inferred from file availability.

## Existing host interfaces inspected

Draft's clean local source at `d1605f28999b72fd134d54c2d90c88f86b397934` documents:

- Host `save(text)` and host-owned Save via `file:{save:false}`, with `flush()` then `editor.text` for a coherent larger save.
- A pluggable version store with `list`, `read` and `add`, but versions hold text only. This does not establish persistence for citation records, files or material bindings.
- `actor`, `people`, `comments()`, selection/input/change events and Tools items as available seams. A selection offset is not yet a durable claim anchor; comments are not automatically assessments.

These observations identify integration candidates. Draft's response in180/181 must confirm the supported seam before a dependent public API or host-schema change.

Docs currently wraps Commons `createWorkspaceRevisionStore` in `src/workspace-store.js`. The rehearsal uses that exact installed primitive, not a new store. It does not extend docs' current project schema: its validator currently selects a project catalog, not a manuscript/asset envelope. Randal has selected Docs as the first host; its owner is being consulted before domain-schema integration.

## Reproducible rehearsal

```sh
node --test test/materials.test.mjs

PLAYWRIGHT_BROWSERS_PATH=/path/to/dedicated-playwright-browsers \
CITE_MATERIALS_COMMONS_STORE=../docs.inator/node_modules/@inator/ui/src/workspace-revisions.js \
node test/materials-host-browser.mjs
```

The [synthetic fixture](../../test/fixtures/materials.mjs) creates a real one-page PDF, two revisions of supplementary CSV bytes and a restricted CSV. It invents its own paper and data; no private corpus or external provider is involved. The PDF is readable through cite's existing extraction path and explicitly limits its conclusion to forty students at one university, providing a usable claim-overstatement example for stage3.

The [browser rehearsal](../../test/materials-host-browser.mjs) uses dedicated Chromium and a narrowly scoped local fixture server. It imports the existing Commons revision-store module from the explicit path. It stores source, cache, bindings and fixture bytes in one revision value; closes/reopens the store; renders a public view; fetches the human links and compares their bytes to exact SHA256 revision identifiers. A restricted descriptor is omitted. A binding can select a pre-existing newer file revision, while prior history retains the original bytes. A stale save is rejected. Explicit restore writes a new revision.

**Evidence scope:** this exercises a Commons primitive and synthetic host adapter. It does not mount docs, CMS or draft, test a real upload/retention/deletion service, or verify editor Cancel/Undo UI. Discarding an unsaved fixture clone is a no-commit case; restoring a saved value is an explicit host revision, not a claim about draft's Undo behavior. A file digest identifies these fixture bytes; the runtime does not authenticate a paper or promise that an external URL remains immutable.

## Verification and remaining gates

Local verification on Node22.24.0: 451 unit tests **PASS**, including11 material tests. All11 material tests also **PASS** on minimum Node22.13.0. Dedicated Chromium159.0.8154.6 rehearsal **PASS**. The reused Commons primitive's SHA256 is `a05ff7df11896b0fc8a81c056beb9f3298b192dfc8ec5e7db19d543e1f3d289e`; this pin identifies the assay dependency, not a Commons product-release claim.

Independent bounded source/privacy/testing/reader-copy/authorship review **PASS** after two confirmed defects were fixed and independently retested: normalized root-relative paths becoming network-path links, and later host callbacks mutating already-checked descriptor objects. Regressions cover both. Exact ID/revision whitespace rejection and narrow callback arguments also pass. The reader label uses “Full text” so non-paper sources remain accurate.

This completes a **locally verified prototype/rehearsal deliverable**, not stage2 owner acceptance or integration. Next: draft reviews the field shape/current hooks, Docs guides the selected first-host adapter and owners verify coherent saves in that actual application, and approved reader configuration/package surfaces are integrated. Claim assessment, model execution, human decisions and scoreboard events remain separate stage3 work. No release version or live activation is assigned.


## Draft owner response

[Draft180](https://github.com/randal-cox/draft.inator/issues/180#issuecomment-8104375428) reviewed the shape/hooks against main `fbacfc5` and found them suitable by inspection; it did not execute the prototype tests. [Reported maintainer decisions](https://github.com/randal-cox/draft.inator/issues/180#issuecomment-8104517473) keep bindings in host storage, use the host revision and leave cite markers unchanged. A materials option is approved in principle alongside Draft's resource picker; this is not a bound/shipped public API. Record IDs remain bare cache IDs. Per-document staged-binding pruning must preserve the separate uncited project library and immutable files. Current execution gates and later claim-checking timing are kept in the [workstream](scholarly-evidence-workstream.md#owner-decisions-and-pin-correction).
