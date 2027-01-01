# Build and deploy the learning site

```sh
npm ci
npm run build:learn
npm start
```

Open `http://127.0.0.1:4187/site/`. The build regenerates `site/`; keep authored files in `learn/`, not the output directory. Its explicit public inputs include lessons/reference records, documented examples, freshly authored native sample files and pinned draft editor files. It does not copy the private import catalogue or arbitrary repository files. Npm starter packing copies only tracked files admitted by the package manifest, excluding untracked duplicate files and private corpus material.

The root page introduces concrete uses before opening the tools. The Playground is `playground.html`; the logo returns to the introduction, and published root `?example=…` / `#playground` links continue into the workbench with their query/hash. The playground compiles Markdown locally. Its editable HTML preview uses DOMPurify; this is a host boundary, not a compiler sanitization guarantee. Core examples, fixed import metadata and the editor recipe need no provider account. The separate live import page sends bibliographic reference details to Crossref/Open Library and retains the normal rate-limit/manual/local-record fallbacks.

## Authoring and navigation

The gallery starts with DOI/ISBN markers and optional source-only `cue:` text; metadata is preloaded for offline examples. The advanced metadata editor supports curated records and identifier-free sources. It is not a required authoring format. The Guide documents resolving new identifiers before compilation; the playground does not silently fetch provider metadata.

All generated HTML pages use the shared Masthead navigation: Playground, Import, Guide, an About menu (Summary, Notation and Editor integration), and How to cite. The brand returns to the Playground; the footer links Built with, License and GitHub and shows the library version. Source and Result remain independently collapsible and open by default; advanced reference metadata and Configuration follow the workbench. The Guide combines the quick start, worked examples, notation links and API reference. `tutorials.html` remains a compatibility redirect. Learning workspaces retain their full-width, light appearance; the standalone import demo retains its separate dark-mode support.

The Import area has Document and Bibliography views. Bibliography review adds local interchange-file import, metadata comparison, explicit source checks and recoverable working copies; its dedicated browser regression runs with `npm run test:learn`.

## Downloads

The Playground also downloads the current document’s bibliography in CSL-JSON, BibTeX or RIS. These contain the used references, not every cached library item. Format-loss warnings link to Diagnostics. [Export API and limits](zotero.md#bibliography-files).

The generated site includes a copied-file first-citation ZIP, an npm build starter ZIP with its library tarball, and the full offline learning-site ZIP. Each includes source/configuration and notices. Npm installs the build starter's dependencies and creates its lockfile; the copied-file starter and full learning site need no install. Run `npm start` or `node server.mjs` inside their extracted folders. Modules require HTTP, not `file://`.

`BUILD.json` records the base source commit and whether tracked changes were present. Publish from a clean accepted candidate so that its source commit identifies the actual tree. Native sample attribution/checksums are under `documents/manifest.json`. The pinned draft source manifest records exact Git blob identities; preserve its MIT license.

## GitHub Pages

The workflow `.github/workflows/learning-pages.yml` follows [GitHub's custom Pages workflow](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages). It pins official action commits, uses Node 22.13.0, runs unit/build/browser/learning checks and uploads only `site/`. The hosted timing-gate failures and stopped publication are recorded in the [website milestone](milestones/masthead-adoption.md); the unsuccessful macOS trial was reverted to the original Ubuntu runner. No timing assertion or budget is relaxed. Deployment has separate Pages/OIDC permissions and uses the `github-pages` environment. No provider credentials or private corpus are required. The browser suite installs Playwright's dedicated headless browser rather than using a maintainer's personal Chrome.

Set the repository's Pages source to GitHub Actions. Push to `main`, or dispatch the workflow for an authorized candidate. The completed preview branch no longer deploys on push; final releases deploy from main. Project-relative links work under `/cite.inator/`; no custom domain is required. The [public learning site](https://randal-cox.github.io/cite.inator/) is deployed and verified; see [milestone evidence](milestones/0.5.0.md) for the exact accepted build and downloads. Check the run, live assets and downloaded projects after deployment. The preview branch trigger was removed for the 0.5.0 closeout so subsequent work cannot overwrite the published learning site merely by pushing that old branch.

## Verify a candidate

`npm run test:learn` rebuilds the learning output and runs a browser flow under a project subdirectory. Set `CITATION_CHROME` only when intentionally selecting another test executable. The flow exercises source/configuration/reset, invalid JSON, sanitizer negatives, missing assets, shared bibliography anchors, saved import, native intake, real editor cancellation/import/staging/undo and a downloaded copied-file starter. Full baseline tests and clean npm/minimum-Node checks remain part of the milestone procedure.

Native examples are prebuilt public assets, so ordinary site builds need only npm. To regenerate them, use `scripts/make-learning-documents.py` with python-docx/reportlab and export `learn/documents/sample.md` through Pandoc to ODT. Re-render and visually inspect every native artifact after changes. Their checksums are generated from the delivered bytes.

## Overview and shared credits

The overview explains website citation maintenance and headline features, then exposes the minimal article, JavaScript and HTML in keyboard-accessible tabs. The Guide embeds the actual import and bibliography pages with compact chrome, using the same controls and state transitions as the full workspaces.

### Shared Masthead pin

`learn/vendor/masthead-inator/` contains the unmodified MIT-licensed kit from Masthead **v0.0.1**, commit `fb9d3bbade6ab958b7d42176b84a8d471e733784`. Its `SOURCE.json` records every vendored file's SHA-256; the learning build verifies these before use. To update it, review a specific upstream release, replace the complete kit and license, update the pin and hashes, and repeat the learning checks. Fix shared-kit defects upstream rather than editing this copy.

Cite's choices live in `learn/site.config.mjs`; `scripts/learning-masthead.mjs` adapts them to the existing build. Workspaces use `masthead()`, `footer()`, `masthead.css` and `kit.js` without loading the kit's page styles. How to cite, License and Built with use `shell()` and the shared information-page functions. Cite's existing `brandIconMarkup` supplies the local logo and favicon; no replacement artwork is introduced. Consumer-owned legacy CSS is scoped away from shared chrome, while the vendored kit stays unchanged.

How to cite derives APA, Chicago, MLA and BibTeX from `CITATION.cff`, including version and ORCID. License uses `learn/license-summary.html` through the existing shared summary hook, describing the actual MIT/BSD/Apache combination and DOMPurify’s chosen Apache route/MPL alternative. Built with uses unmodified official project marks where available; their pins and hashes are in `learn/vendor/project-logos/SOURCE.json`. Components without a mark keep their text credit. No upstream logo is invented or hotlinked. Built with identifies shipped dependencies and exposes their license texts; `notices.txt` collects those notices. The offline ZIP includes the shell, logos, styles, scripts and notices. An explicit public-route manifest still limits what the site and ZIP can contain.

`test/masthead-browser.mjs` verifies pinned bytes, one skip-target main per page, shared markup, external-only executable scripts/styles and strict CSP, project-relative links, menus, copy buttons and widths from 320px to desktop. The adapter uses the shared pure functions rather than Masthead's standalone project builder, so its standalone `checkSite()` is not claimed. Existing `checkLearning()` and workflow regressions verify Cite's generated routes and tools. See the [mini-milestone record](milestones/masthead-adoption.md) for candidate status and acceptance; local verification does not imply deployment.

## Recipe mechanisms

Each card introduction names the mechanism and where to inspect it: marker fields in Source, metadata/configuration/tools in JavaScript, or generated structure in HTML. JavaScript and pretty-printed HTML sit side by side before the download buttons; relevant disclosures open on example selection and retain the reader’s choice during edits. Metadata-driven recipes include complete cited records, with the demonstrated fields first. Everyday examples precede the Advanced group.

Playground keeps Everyday, Intermediate and Advanced groups in a sidebar down to 601 px; phones use a grouped Examples disclosure. Downloads live in the toolbar with individual files and selected ZIP export. Diagnostics follows Source, flags warnings/errors, and closes when the last error resolves. HTML starts closed; JavaScript opens for Advanced examples.

### Protected-main dispatch of an accepted source

Keep the Pages environment branch rules. Dispatch the workflow from main with optional `source_ref`, a full lowercase40-character Git SHA. The selected source is checked out and every unit/build/browser/learning/consistency gate runs before deployment. Empty input uses the dispatch revision. `BUILD.json` names the actual source commit, which can differ from the main workflow revision. This permits the accepted website source without merging unrelated implementation into main or widening environment access.

The [Masthead adoption guidance](https://randal-cox.github.io/masthead.inator/kit/#what-every-site-should-have) now recommends this introduction/logo/license pattern. It changed only upstream prose at81b5180; Cite retains its byte-identical0.0.1 kit pin. See [the landing/credits record](milestones/landing-and-credits.md) for current verification and publication state.

The shared footer links to `milestones.html`, What’s new, Built with, License, GitHub and Report a problem. `learn/milestones.md` is the concise public status page; keep it synchronized with the authoritative roadmap and milestone records. The header retains How to cite.
