# Backlog Coach — Requirements

## What it is

A coach-focused authoring tool for well-formed SAFe backlog artifacts — epics, capabilities, features, and stories. Hybrid model: structured templates and a heuristic quality linter that run fully offline, with an optional AI critique layer that is off by default.

**Audience:** Agile coaches running backlog workshops, starting with DoD/government program environments. Portability is a first-class requirement: the deliverable is a single HTML file that runs from disk, a network share, SharePoint, or any static web server. No installation, no backend, no telemetry.

## Hard constraints (DoD posture — non-negotiable)

1. **Single-file deliverable.** `npm run build` must emit one self-contained `dist/index.html` (vite-plugin-singlefile, already configured). All JS and CSS inlined.
2. **Zero runtime network dependencies.** No CDN imports, no Google Fonts, no analytics, no external calls of any kind — except the user-initiated AI critique (see below). The current `@import` of Google Fonts in `src/App.jsx` MUST be removed: either vendor the fonts (base64 woff2 inlined via the single-file build) or fall back to a system font stack. This is the first task.
3. **AI is opt-in and clearly fenced.** The app must be fully functional with AI disabled. AI settings live behind a settings panel, default off.
4. **No data leaves the machine** except the artifact text the user explicitly sends for AI critique. Say so in the UI next to the button.

## MVP features

Already implemented in the prototype (`src/App.jsx` is the ported prototype — refine, don't rewrite):

1. Four artifact types (Epic / Capability / Feature / Story) with correct SAFe anatomy as guided fields
2. Live assembled card preview, blanks shown as `____`
3. Offline heuristic linter — 0–100 score, severity findings (fail/warn/pass), bands: Needs coaching / Workable / Workshop-ready
4. Workshop mode — large type for projection plus coach's teaching tips
5. Good/bad teaching example library per artifact type
6. Copy card text to clipboard

To build:

7. **Artifact library** — save/load/delete drafts, persisted to localStorage. List view with type badge, name/first line, score, last-edited date. Export/import the whole library as a JSON file (coaches move between machines; localStorage is per-browser).
8. **Export** — copy as Markdown, and download a single artifact as `.md`. Format suitable for pasting into Jira/ADO descriptions.
9. **Settings panel** — AI critique configuration: enabled toggle (default off), API base URL (default `https://api.anthropic.com`, editable to support gateways/Bedrock proxies), model name, API key. Key stored in localStorage only if the user explicitly checks "remember on this machine"; otherwise session memory only. Plain warning text about not entering keys on shared machines.
10. **AI critique wiring** — move the hardcoded fetch out of the component into a small client module respecting the settings. Direct browser calls to the Anthropic API require the `anthropic-dangerous-direct-browser-access: true` header and the `x-api-key` header. Handle CORS/network failure with the existing graceful fallback message.
11. **Print stylesheet** — printing yields just the card (and optionally the linter findings), clean on white. Coaches print cards for physical workshop walls.
12. **Backlog Wizard intake** — a guided intake page where coaches capture what is being built, primary users, expected features, outcomes, non-functional requirements, and whether more than one ART is involved. Generate a starter backlog into the artifact library: epic, features, stories, and capabilities only when multiple ARTs are selected. Default generation is offline/rule-based; optional AI generation uses the configured AI settings and explicitly sends the intake fields to the configured endpoint. Output is draft coaching material, not final scope.
13. **Coding AI export** — export the backlog library as Markdown intended for coding agents such as Claude Code or Codex. Include grouped backlog context, artifact text, acceptance criteria, quality notes, optional MVP breakout, and an explicit instruction that the coding AI should interview the user one question at a time when requirements are unclear.

## Out of scope for MVP

- Multi-user/collaboration, accounts, server backend
- Jira/ADO API integration (export is copy/paste by design)
- WSJF scoring, estimation, dependency mapping
- Localization

## Quality bar

- Works in current Chrome and Edge (DoD standard browsers)
- Responsive to 390px; usable projected at 1080p in workshop mode
- Keyboard navigable; visible focus states; respects `prefers-reduced-motion`
- The linter heuristics live in pure functions, unit-testable without the DOM
