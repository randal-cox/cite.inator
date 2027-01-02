# Manual source authoring — 0.7 preview

The preview provides personal communication, webpage, video and audio records through one portable source model. General Zotero connection, embedding, storage and claim checking are not part of this module. The optional site-selected CSL formatter now integrates with compilation/inspection for its documented in-text subset. Without the optional formatter, new communication/video/audio kinds use legacy fallback output and emit `citation-source-formatting-review-required`; this is not certified source/style coverage. Titleless communication fallback does not invent a title.

## Inline source details

```text
{cite conversation type:communication person:"Example, Mira" date:2027-01-01 medium:conversation}

Again {cite conversation}.

{cite lecture type:video title:"Synthetic lecture" person:"Example, Mira" date:2027-01-01 url:"https://example.org/lecture" time:"02:13–02:28"}
```

Personal communications require a person or organization, not a fabricated title or identifier. Other new-source forms require a title. Dates accept known precision (`YYYY`, `YYYY-MM`, `YYYY-MM-DD`) and must be real dates. `person:` is repeatable; `Family, Given, Suffix` is structured, while a name without commas is retained literally. `organization:` is always literal. `director:` and `director-literal:` preserve the creator role and distinguish literal names containing commas.

Other source fields are `type`, `title`, `date`, `url`, `site`, `platform`, `medium`, `description`, `accessed` and `updated`. The URL contract remains HTTPS. A video or audio `time:` is occurrence data: seconds, `MM:SS` or `HH:MM:SS`, optionally a start–end range, with up to millisecond precision. End must follow start; `time:` and `locator:` cannot coexist on one citation. Timestamp data is retained in `citationDescriptions.items[].time` as explicit `startSeconds`/`endSeconds` for host use. It is not inserted into the source record or used as a new work identity.

Repeated source declarations for one known identity must agree. Conflicting fields or identifier ownership fail explicitly. Source declarations supplement/override the selected document snapshot, retaining author provenance; old tags and unrelated cache inputs are unchanged. Keep the compiler’s returned source snapshot when saving. A later short citation still renders after the full first mention is removed, provided the host saved that snapshot with the document.

## Host staging

```js
import {prepareSourceCitation} from 'cite-inator/sources';
const staged = prepareSourceCitation({
  type:'communication', person:'Example, Mira',
  date:'2027-01-01', medium:'conversation'
}, cache);
// staged.record, staged.cache, staged.source, staged.diagnostics
```

No persistence happens in this call. Commit source and the full referenced record snapshot together. Cancel writes nothing; the host owns document revision, Save/Undo and project-library retention. New IDs include normalized creator data, and equal generated-ID reuse retains the existing record and provenance. An explicit `recordId` selects the record to edit; accidental collisions cannot silently replace a different record.

`writeSourceCitation(record, {includeSource:true})` writes a complete first-use tag only within its safe representation. It rejects richer fields, unsupported source kinds or names it cannot preserve. `{includeSource:false}` writes a short reference. `prepareSourceCitation` defaults to `includeSource:'auto'`: when full inline representation would be lossy, it returns a short reference plus the complete snapshot and `source-reference-snapshot-required` diagnostic. A short marker alone is not a portable document export; always retain its referenced records. Internal creator identities and display overrides remain in that saved record rather than leaking into a source tag.

Copied files expose the same API from `citation-sources.mjs`. Its adjacent `citation-sources.css` supplies scoped dialog styles. The npm source entry for the dialog is `cite-inator/source-dialog`; CSS is `cite-inator/sources.css`.

## Reusable dialog

```js
import {createSourceDialog} from 'cite-inator/source-dialog';
const dialog=createSourceDialog(container, {
  cache,
  onSave: async staged => saveSourceAndRecordsTogether(staged)
});
dialog.open();
```

The dialog stages the same source model and marker as direct authoring. Optional `record` selects an existing supported source; optional `time` is a citation range string. `formatPreview(staged)` may synchronously supply a formatted preview string. The host provides persistence, embeds and site-wide formatting. Rejected saves keep the dialog open. Pending saves prevent edits and dismissal until the callback settles. The host must provide a bounded, atomic save operation.

The initial dialog supports the four new-source families, preserves all visible creators and unknown source fields in the selected snapshot, and rejects stale record/cache mismatches rather than choosing one silently. It does not edit every bibliography kind. Existing optional values remain available when cleared. Unknown media labels are retained. Close/destroy the dialog when finished; native Escape, focus restoration and mobile reflow are tested.

`demos/sources/` demonstrates both manual tags and the dialog using synthetic data. Its working library is page-local, not a document-storage service. No real private correspondence, videos or manuscripts are included.

`SOURCE_NAME_FIELDS` lists the tag fields containing creator names (`person`, `organization`, `director`, `director-literal`) for host anonymity checks. This is not a complete anonymity detector: titles, descriptions and URLs may also identify people. The dialog restores focus through nested open shadow roots and may be mounted inside or beside one.

The separate [optional CSL formatter](csl-formatter.md) can supply a host-rendered preview from whole-document data. Pass the initialized formatter to compilation explicitly; the default reader does not load it.
