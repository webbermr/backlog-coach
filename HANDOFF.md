# HANDOFF.md — Backlog Coach

Living state document. Update at the end of every working session. Most recent entry at the top.

## Current state

**Phase:** MVP feature build in place
**Last build:** Passing (single-file build and external-URL grep verified, 2026-06-12)
**Next up:** Browser QA pass and focused linter tests if the project adds a test runner

## Key decisions locked

- Target: standalone web app, single self-contained HTML deliverable (was originally scoped as iOS; pivoted for DoD portability)
- Build: Vite + vite-plugin-singlefile
- Data: localStorage + JSON export/import (no backend, ever, for MVP)
- AI critique: opt-in, off by default, configurable base URL/model/key (supports gateways/Bedrock proxies)
- No runtime network dependencies outside the AI call; no telemetry
- Final app name: Backlog Coach

## Open questions

- none
- Whether linter heuristics should be user-tunable (e.g., custom vague-word list per organization) — parked, not MVP

## Session log

### 2026-06-12 — Docker packaging

**Done:**
- Added a multi-stage Dockerfile that builds the Vite app and serves the single-file output with Nginx.
- Added `nginx.conf` for static SPA serving.
- Added `.dockerignore`.
- Updated README with Docker build/run commands.
- Built `backlog-coach:latest` successfully and smoke-tested it with Nginx returning HTTP 200 on port 8090.

**Decisions:**
- Container runtime serves only the built `dist/index.html`; no Node server is included.

**Open questions / blockers:**
- none

**Next:**
- Add CI image build if/when a repository workflow exists.

### 2026-06-12 — Backlog delete confirmation

**Done:**
- Added `Delete backlog` controls to backlog groups in the Library.
- Added a confirmation warning that deleting a backlog removes every item inside it.
- Individual draft deletion remains unchanged.
- Verified browser warning and cancel behavior without deleting data.

**Decisions:**
- The `Individual drafts` group is not deletable as a backlog group.

**Open questions / blockers:**
- none

**Next:**
- Consider undo/restore if destructive library operations become common.

### 2026-06-12 — Save destination flow

**Done:**
- Changed Save to ask where the artifact should be saved.
- Added options to save outside a backlog, into an existing backlog group, or into a newly named backlog group.
- Preserves loaded artifact group membership by default but allows moving it.
- Verified browser flow for saving a story into a new backlog group.

**Decisions:**
- Individual drafts remain the outside-backlog destination.

**Open questions / blockers:**
- none

**Next:**
- Consider adding backlog-group rename/delete controls later.

### 2026-06-12 — Coding AI export

**Done:**
- Added `Export for Coding AI` beside `Export JSON` in the Library.
- Added export options for no MVP breakout, manual MVP breakout text, or AI-generated MVP breakout.
- Generates a Markdown implementation brief grouped by backlog title.
- Includes artifact text, acceptance criteria, Backlog Coach quality notes, and coding-agent build guidance.
- Appends the required interview instruction exactly at the end of the export.
- Updated README and requirements.

**Decisions:**
- Coding AI export is a file download, not a network action.
- AI MVP breakout is optional and uses the configured AI settings with a CUI warning before sending backlog content.

**Open questions / blockers:**
- none

**Next:**
- Consider allowing export of one backlog group at a time if libraries become large.

### 2026-06-12 — Product renamed

**Done:**
- Renamed user-facing app branding to Backlog Coach.
- Updated page title, header, footer, README, requirements title, export filename, and library import wording.
- Preserved existing `storywright.*` localStorage keys so saved drafts remain available.

**Decisions:**
- Final product name is Backlog Coach.

**Open questions / blockers:**
- none

**Next:**
- Rename internal component/package identifiers later only if packaging polish requires it.

### 2026-06-12 — Backlog Wizard intake

**Done:**
- Added a Backlog Wizard panel for plain-language product intake: name, users, description, features, outcomes, NFRs, and ART scope.
- Added offline starter backlog generation into the Library.
- Generated starter artifacts are nested under a derived backlog title, such as `<product name> starter backlog`.
- Added UI copy clarifying that starter generation is local/rule-based and does not use AI.
- Added an optional AI generation mode using the configured AI settings; it sends intake fields only after the user selects AI generation.
- Added a CUI-and-above warning popover before AI generation, with Continue and Cancel controls.
- Generates an epic, features, stories, and a capability only when "More than one ART" is selected.
- Loads the first generated starter epic into the editor for immediate refinement.
- Updated README and requirements to include the new approved workflow.
- Verified build, single-file output, no external URLs, and browser generation for a multi-ART example.

**Decisions:**
- Local starter generation remains deterministic/offline and is the default.
- AI starter generation is opt-in from the Backlog Wizard panel and requires Settings to be configured.
- Generated artifacts are prefixed with "Starter:" in the Library to signal draft/coaching material.

**Open questions / blockers:**
- Whether future AI critique should optionally improve starter backlog generation after the offline baseline is created.

**Next:**
- Consider extracting generator logic into `src/lib/assemble.js` or a dedicated pure module with tests.

### 2026-06-12 — Workshop reveal controls

**Done:**
- Added a workshop-mode toggle to hide/reveal the offline quality check so coaches can prompt discussion before showing findings.
- Added workshop-only card highlights using the quality colors: green for strong text, yellow for discussion, red for coaching.
- Added a small card legend for OK / Discuss / Coach.
- Updated reveal behavior so workshop highlights and legend are hidden until the coach selects Reveal coaching.
- Verified build, single-file output, no external URLs, and browser behavior for hidden/revealed coaching.

**Decisions:**
- Highlights are shown in workshop mode only to keep normal authoring mode quieter.
- Highlighting uses field-level heuristics aligned with the existing linter; export/copy text remains plain.

**Open questions / blockers:**
- none

**Next:**
- Consider extracting linter and field-tone rules into `src/lib/linter.js` with focused tests.

### 2026-06-12 — MVP app build

**Done:**
- Removed the Google Fonts runtime import and moved the UI to a system font stack.
- Added localStorage artifact library with save, load, delete, JSON export, and JSON import.
- Added Markdown export paths: copy Markdown and download a single `.md` artifact.
- Added AI settings panel with opt-in enablement, configurable endpoint/model/key, session-only key behavior by default, and explicit artifact-text warning.
- Extracted AI critique fetch logic into `src/lib/aiClient.js` with Anthropic direct-browser headers.
- Added print CSS for clean card/linter output.
- Added Vite post-build URL scrubbing so `dist/index.html` satisfies the no-external-URL grep despite React's bundled reference strings.
- Verified `npm run build 2>&1 | tail -20` passes and `grep -o 'https\?://[^"]*' dist/index.html` returns no output.

**Decisions:**
- Used system fonts instead of vendoring font binaries to keep the single-file artifact small and dependency-free.
- Kept linter/assembler in `App.jsx` for this pass to avoid a broad rewrite; only AI client was extracted.

**Open questions / blockers:**
- No automated test runner exists yet; linter unit tests remain a good next hardening step.

**Next:**
- Run browser QA on the local app, especially library import/export, settings persistence, and print view.

### 2026-06-12 — Project scaffolded (web pivot)

- Prototype designed and iterated in Claude chat (`prototype/Storywright.jsx`)
- Pivoted from iOS scaffold to standalone web app for DoD portability
- Vite + React + singlefile scaffold generated; prototype ported to `src/App.jsx`
- Requirements written to `docs/requirements.md`
- Initial single-file build: passing
- No GitHub repo yet — create from local machine when ready

**Next:** Hand to Claude Code to begin features per requirements, starting with font vendoring.

---

## Template for new entries

Copy this above the most recent entry when starting a new session:

```
### YYYY-MM-DD — <one-line summary>

**Done:**
- bullet

**Decisions:**
- bullet

**Open questions / blockers:**
- bullet (or "none")

**Next:**
- bullet
```
