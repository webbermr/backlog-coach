# Start prompt

Paste this into Claude Code or Codex when you're ready to begin building features.

---

You are picking up development of **Backlog Coach** — a standalone web application (React + Vite, single-file build). The original interactive prototype has been ported to `src/App.jsx`.

**Before you do anything else:**

1. Read `CLAUDE.md` (if you're Claude) or `AGENTS.md` (if you're Codex) — these are your operating rules.
2. Read `docs/requirements.md` — this is the MVP scope, including the hard DoD constraints.
3. Run `npm install && npm run dev` and look at the app — `src/App.jsx` is the working prototype port and the interaction reference.
4. Read `HANDOFF.md` — current state and what's next.

**Then:** confirm you've read those files, summarize back to me what the app is and what the MVP scope is, and start with **Task 1: remove the Google Fonts `@import`** (vendor the fonts into the single-file build or fall back to a system stack) — the build must end up with zero runtime network dependencies.

**Working rules (also in CLAUDE.md / AGENTS.md):**

- After every code change, run the build:
  ```bash
  npm run build 2>&1 | tail -20
  ```
  Fix failures before stopping.
- Preserve the single-file deliverable: `dist/index.html` must remain fully self-contained.
- Ask before adding any dependency — supply-chain surface matters for this audience.
- Refine `src/App.jsx` in place; `prototype/Storywright.jsx` stays frozen as the reference.
- Update `HANDOFF.md` at the end of every session.

If no git repo exists yet, initialize one (`git init -b main`) and make an initial commit before starting work. Ask me before creating a GitHub remote.

Ready when you are.
