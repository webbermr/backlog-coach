# AGENTS.md — Storywright

You are working on **Storywright**, a standalone web application built with React + Vite. This file is your operating manual for the project. Read it before making changes.

## What this app is

A coach-focused authoring tool for well-formed SAFe backlog artifacts (epics, capabilities, features, stories) — offline templates and quality linting, with optional AI critique.

**Audience:** Agile coaches running backlog workshops in DoD/government environments. Portability is the whole point: the deliverable is one self-contained HTML file.

**MVP scope:** see `docs/requirements.md`. Don't build past MVP without explicit user approval.

## Stack and conventions

- **UI:** React 18, single-page, dark theme default
- **Build:** Vite + vite-plugin-singlefile — `npm run build` emits one `dist/index.html`
- **Data:** localStorage (artifact library), JSON file export/import for portability
- **Network:** none at runtime, except the opt-in AI critique call
- **Styling:** inline styles + a small `<style>` block as in the prototype is fine for now; if it gets unwieldy, plain CSS modules — no Tailwind, no styled-components, no UI kit
- **Architecture:** keep it simple — components + pure-function modules (linter, assembler, storage, AI client). No Redux/Zustand without asking.

## The build-and-fix loop (non-negotiable)

After every code change, run:

```bash
npm run build 2>&1 | tail -20
```

If the build fails, fix the issues before stopping. Do not hand a broken build back to the user. If a fix isn't obvious after two attempts, surface the error and ask.

Verify the single-file constraint after build: `dist/index.html` must be the only artifact needed, with no external URLs in it (`grep -o 'https\?://[^"]*' dist/index.html` should return nothing once fonts are vendored — the AI endpoint URL lives in user settings, not the bundle).

## DoD posture (treat as hard requirements)

- Zero runtime network dependencies. First task: remove the Google Fonts `@import` in `src/App.jsx` — vendor the fonts or use a system font stack.
- No telemetry, no analytics, no external resources.
- AI critique is opt-in, off by default, with explicit UI text that artifact text is sent to a configured endpoint.

## Working with the prototype

`prototype/Storywright.jsx` is the original interactive prototype and the visual/interaction reference. `src/App.jsx` started as a copy of it — refine in place rather than rewriting. The prototype is the spec; if the user wants something different, they'll say so.

## File and folder conventions

- `src/App.jsx` — root component (split into `src/components/` as it grows)
- `src/lib/` — pure logic: `linter.js`, `assemble.js`, `storage.js`, `aiClient.js`
- `src/components/` — extracted UI components, one per file
- `docs/` — requirements and the start prompt

## Updating documentation

- **HANDOFF.md** — update after every meaningful session: what was done, decisions made, what's next, blockers
- **README.md** — update when features ship, dependencies change, or setup steps shift
- **docs/requirements.md** — update if scope changes; don't quietly drift from it

## Things to ask before doing

- Adding any dependency (each one is supply-chain surface for a DoD tool — the bar is high)
- Adding any runtime network call beyond the AI critique
- Changing the single-file build approach
- Adding a backend or server component of any kind

## Things to just do

- Implement features listed in requirements
- Extract components and pure-function modules from `App.jsx`
- Write or fix tests for the linter logic
- Update HANDOFF.md as work progresses
- Run the build-and-fix loop after every change
