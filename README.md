# Backlog Coach

Backlog artifacts, well-formed by construction. A coach-focused authoring tool for SAFe epics, capabilities, features, and stories — guided templates, a live card preview, and an offline quality linter, with optional AI critique.

**Status:** MVP feature build in place. See `HANDOFF.md`.

## Why it exists

Most backlog items are badly written, and coaches fix them by hand. Backlog Coach enforces the anatomy (epic hypothesis statements, benefit hypotheses, INVEST-shaped stories), scores quality as you type, and gives coaches a projectable workshop mode with teaching examples.

Built for restricted environments: the entire app compiles to **one self-contained HTML file** with zero runtime network dependencies. Run it from disk, a share drive, or SharePoint. The AI critique layer is opt-in and off by default.

## Features

- Guided anatomy forms for all four SAFe artifact types
- Live assembled card preview (blanks visible as `____`)
- Offline heuristic linter — 0–100 score with coaching findings
- Workshop mode: projection-sized type + facilitation tips
- Good/bad teaching examples per artifact type
- Draft library saved in localStorage, with JSON export/import
- Backlog Wizard intake that generates a starter backlog from plain-language product context, locally or via opt-in AI
- Copy plain card text, copy Markdown, download a single artifact as `.md`, and export the backlog as a coding-AI Markdown brief
- Settings panel for optional AI critique via configurable Anthropic-compatible endpoint
- Print stylesheet for clean physical workshop cards

## Getting started

```bash
npm install
npm run dev        # local dev server
npm run build      # emits the single-file dist/index.html
```

Open `dist/index.html` directly in a browser — no server required.

## Docker

Build and run the containerized app:

```bash
docker build -t backlog-coach .
docker run --rm -p 8080:80 backlog-coach
```

Then open `http://localhost:8080`.

The production build is expected to satisfy:

```bash
grep -o 'https\?://[^"]*' dist/index.html
```

with no output. The AI endpoint is configured by the user at runtime and AI remains off by default.

## Project docs

- `docs/requirements.md` — MVP scope and DoD constraints
- `docs/start-prompt.md` — kickoff prompt for LLM-assisted development
- `CLAUDE.md` / `AGENTS.md` — agent operating rules
- `HANDOFF.md` — living state doc
