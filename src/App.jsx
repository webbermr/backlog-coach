import { useState, useEffect } from "react";
import { DEFAULT_AI_SETTINGS, critiqueArtifact, generateBacklogWithAI, generateMvpBreakdownWithAI } from "./lib/aiClient.js";

// ─────────────────────────────────────────────────────────────────────────────
// STORYWRIGHT — working title
// Coach-focused hybrid authoring tool for SAFe backlog artifacts.
// Offline core: guided templates + heuristic quality linter.
// Optional AI layer: Claude critique (clearly separated, fails gracefully).
// ─────────────────────────────────────────────────────────────────────────────

const TYPE_META = {
  epic: {
    label: "Epic",
    color: "#D97A28",
    tint: "#FBEFE3",
    tagline: "A hypothesis, not a big feature",
  },
  capability: {
    label: "Capability",
    color: "#2E8C84",
    tint: "#E4F1F0",
    tagline: "Spans ARTs, delivered in a PI",
  },
  feature: {
    label: "Feature",
    color: "#3B6FB5",
    tint: "#E7EEF8",
    tagline: "Benefit hypothesis + acceptance criteria",
  },
  story: {
    label: "Story",
    color: "#C9A227",
    tint: "#F9F3DC",
    tagline: "Small, testable, valuable",
  },
};

const FIELD_DEFS = {
  epic: [
    { key: "forWhom", label: "For", placeholder: "installation emergency managers at CONUS bases", hint: "The specific customer. 'Users' is a red flag." },
    { key: "who", label: "Who", placeholder: "need to assess infrastructure dependencies before an exercise", hint: "Their need or job to be done." },
    { key: "the", label: "The", placeholder: "KEYSTONE resilience platform", hint: "Solution name." },
    { key: "isA", label: "Is a", placeholder: "browser-based tabletop exercise tool", hint: "Solution category." },
    { key: "that", label: "That", placeholder: "cuts exercise prep time from weeks to days", hint: "The key benefit. Make it measurable." },
    { key: "unlike", label: "Unlike", placeholder: "manual PowerPoint-driven exercises", hint: "Current state or alternative." },
    { key: "ourSolution", label: "Our solution", placeholder: "generates scenario injects from real installation data", hint: "The differentiator." },
    { key: "leadingIndicators", label: "Leading indicators", placeholder: "3 pilot installations onboarded by end of PI 2; exercise prep time measured under 5 days", hint: "Early measures that the hypothesis is working.", multiline: true },
    { key: "mvp", label: "MVP definition", placeholder: "Single-scenario exercise with manual inject entry, one installation", hint: "The smallest thing that tests the hypothesis.", multiline: true },
  ],
  capability: [
    { key: "name", label: "Capability name", placeholder: "Cross-domain exercise data exchange", hint: "Short phrase, behavior-oriented." },
    { key: "description", label: "Description", placeholder: "Enable exercise data to flow between the planning ART and the assessment ART...", hint: "What it does and which ARTs it spans.", multiline: true },
    { key: "benefitHypothesis", label: "Benefit hypothesis", placeholder: "Reduces duplicate data entry across ARTs by 80%, measured via...", hint: "Measurable. If you can't measure it, it's a wish.", multiline: true },
  ],
  feature: [
    { key: "name", label: "Feature name", placeholder: "Scenario inject scheduling", hint: "Verb-noun phrase works well." },
    { key: "benefitHypothesis", label: "Benefit hypothesis", placeholder: "Facilitators can pre-schedule injects, reducing live-exercise workload by half", hint: "Who benefits, how, and how you'd know.", multiline: true },
  ],
  story: [
    { key: "persona", label: "As a", placeholder: "exercise facilitator running a multi-team event", hint: "Specific persona. Never just 'user'." },
    { key: "want", label: "I want", placeholder: "to queue injects with release times", hint: "The capability, from their point of view." },
    { key: "soThat", label: "So that", placeholder: "I can focus on facilitation instead of clock-watching", hint: "The value. If this is empty, why build it?" },
  ],
};

const AC_LABEL = {
  epic: null,
  capability: "Acceptance criteria",
  feature: "Acceptance criteria",
  story: "Acceptance criteria (Given / When / Then)",
};

// ── Example library (the coach's teaching deck) ──────────────────────────────
const EXAMPLES = {
  epic: {
    good: {
      fields: {
        forWhom: "PEO program managers preparing milestone reviews",
        who: "need current program metrics without chasing teams for slides",
        the: "Portfolio Insight dashboard",
        isA: "self-service reporting capability",
        that: "cuts milestone-review prep from 2 weeks to 2 days",
        unlike: "the current quarterly slide-deck scramble",
        ourSolution: "pulls live data from team tooling with no manual entry",
        leadingIndicators: "2 programs piloted by end of PI 1; prep effort logged under 16 hours per review",
        mvp: "Read-only dashboard for one program, fed by existing Jira data",
      },
      note: "Specific customer, measurable benefit, honest MVP. The hypothesis can fail — that's the point.",
    },
    bad: {
      fields: {
        forWhom: "users",
        who: "want a better experience",
        the: "new system",
        isA: "modernization effort",
        that: "improves efficiency",
        unlike: "the legacy system",
        ourSolution: "is modern and user-friendly",
        leadingIndicators: "",
        mvp: "",
      },
      note: "Every classic failure in one card: generic persona, unmeasurable benefit, no indicators, no MVP. Nothing here can be proven wrong, so nothing can be learned.",
    },
  },
  capability: {
    good: {
      fields: {
        name: "Unified identity across mission systems",
        description: "Single sign-on spanning the Planning ART and Assessment ART applications, using the enterprise IdP",
        benefitHypothesis: "Cuts account-management tickets by 60% and removes the #1 onboarding blocker reported in team retros",
      },
      ac: ["User authenticates once and reaches apps on both ARTs", "Account deprovisioning completes within 24h of departure", "Audit log captures all auth events per security policy"],
      note: "Clearly spans ARTs, hypothesis tied to a known pain with a number attached.",
    },
    bad: {
      fields: {
        name: "Improve security",
        description: "Make the systems more secure",
        benefitHypothesis: "Better security posture",
      },
      ac: [],
      note: "This is a goal, not a capability. No scope, no measure, no criteria — undeliverable as written.",
    },
  },
  feature: {
    good: {
      fields: {
        name: "Inject timeline view",
        benefitHypothesis: "Facilitators see all scheduled injects on one timeline, eliminating the spreadsheet cross-check that caused 3 missed injects last exercise",
      },
      ac: ["Timeline shows all injects in scenario order with release times", "Overdue injects are visually flagged", "Facilitator can release an inject directly from the timeline"],
      note: "Benefit names a real, observed problem. AC are testable behaviors, not implementation notes.",
    },
    bad: {
      fields: {
        name: "Database optimization",
        benefitHypothesis: "Faster queries",
      },
      ac: ["Refactor the queries", "Use indexes"],
      note: "Implementation masquerading as a feature. If it's enabler work, write it as an enabler with a measurable outcome ('p95 page load under 1s').",
    },
  },
  story: {
    good: {
      fields: {
        persona: "exercise facilitator running a multi-team event",
        want: "to mark an inject as delivered with one tap",
        soThat: "the master scenario log stays accurate without breaking my flow",
      },
      ac: ["Given an active inject, when I tap Delivered, then it's timestamped in the log", "Given a delivered inject, when I view the timeline, then it shows as complete", "Given a mis-tap, when I undo within 10s, then the log entry is removed"],
      note: "Small, testable, and the 'so that' explains why anyone cares. Could be demoed in a sprint review in 30 seconds.",
    },
    bad: {
      fields: {
        persona: "user",
        want: "to update the database schema for injects",
        soThat: "",
      },
      ac: [],
      note: "A task wearing a story costume. No persona, no value, starts with implementation. Either rewrite around user value or make it an explicit enabler.",
    },
  },
};

const TEACHING_TIPS = {
  epic: [
    "Run the 'falsifiability test': ask the room what evidence would kill this epic. Silence means it's not a hypothesis.",
    "If the MVP box is hard to fill, the epic is probably a roadmap wearing a trench coat.",
  ],
  capability: [
    "Ask: which ARTs does this span? If the answer is one, it's a feature.",
    "Capabilities fit in a PI. If it can't, decompose before estimating.",
  ],
  feature: [
    "Cover the benefit hypothesis and read just the name. Can the room guess the benefit? If not, the name needs work.",
    "Acceptance criteria describe behavior, not architecture. 'Uses Redis' is not a criterion.",
  ],
  story: [
    "Empty 'so that' is the most common smell. Make the team finish the sentence out loud.",
    "If the story starts with a technical verb (refactor, migrate, update), ask whether it's really an enabler.",
  ],
};

// ── Heuristic linter (fully offline) ─────────────────────────────────────────
const VAGUE = ["improve", "better", "easy", "easier", "fast", "faster", "various", "some", "user-friendly", "robust", "seamless", "modern", "efficient", "efficiency", "leverage", "enhance", "optimize", "streamline"];
const MEASURE_HINTS = /(\d|%|percent|hour|day|week|minute|reduce|cut|increase|under|over|within|from .* to)/i;
const TECH_VERBS = /^(update|refactor|migrate|configure|install|fix|implement|create table|modify|upgrade)\b/i;

function lintArtifact(type, fields, ac) {
  const findings = []; // {severity: 'fail'|'warn'|'pass', text}
  const all = Object.values(fields).join(" ").toLowerCase();
  const vagueHits = VAGUE.filter((w) => new RegExp(`\\b${w}\\b`).test(all));

  const add = (severity, text) => findings.push({ severity, text });

  if (type === "story") {
    const p = (fields.persona || "").trim().toLowerCase();
    if (!p) add("fail", "No persona. Who is this for?");
    else if (["user", "users", "a user", "the user", "customer"].includes(p)) add("fail", "Generic persona ('user'). Name a real role.");
    else add("pass", "Specific persona named.");

    if (!(fields.soThat || "").trim()) add("fail", "Missing 'so that' — the value statement. This is the most common story smell.");
    else add("pass", "Value statement present.");

    if (TECH_VERBS.test((fields.want || "").trim())) add("warn", "'I want' starts with a technical verb. This may be a task or enabler, not a user story.");

    if (ac.filter((a) => a.trim()).length === 0) add("fail", "No acceptance criteria. Untestable as written.");
    else if (ac.filter((a) => /given|when|then/i.test(a)).length === 0) add("warn", "AC present but none use Given/When/Then. Consider restating as testable scenarios.");
    else add("pass", `${ac.filter((a) => a.trim()).length} testable acceptance criteria.`);

    const totalLen = (fields.persona + fields.want + fields.soThat).length;
    if (totalLen > 400) add("warn", "Long story text. Could this split into smaller stories? (INVEST: Small)");
  }

  if (type === "feature" || type === "capability") {
    const bh = fields.benefitHypothesis || "";
    if (!bh.trim()) add("fail", "No benefit hypothesis. A feature without a benefit is just scope.");
    else if (!MEASURE_HINTS.test(bh)) add("warn", "Benefit hypothesis has no measure. How would you know it worked?");
    else add("pass", "Benefit hypothesis includes a measurable signal.");

    const realAC = ac.filter((a) => a.trim());
    if (realAC.length === 0) add("fail", "No acceptance criteria.");
    else if (realAC.length === 1) add("warn", "Only one acceptance criterion. Most features need 3–5.");
    else add("pass", `${realAC.length} acceptance criteria.`);

    if (TECH_VERBS.test((fields.name || "").trim()) || /database|refactor|api|schema/i.test(fields.name || "")) {
      add("warn", "Name reads as implementation. If it's enabler work, label it as an enabler with an outcome measure.");
    }
    if (type === "capability" && !/art|train|team/i.test(fields.description || "")) {
      add("warn", "Description doesn't mention which ARTs this spans. If it fits in one ART, it's a feature.");
    }
  }

  if (type === "epic") {
    const required = ["forWhom", "who", "the", "that", "unlike", "ourSolution"];
    const missing = required.filter((k) => !(fields[k] || "").trim());
    if (missing.length) add("fail", `Hypothesis statement incomplete (${missing.length} blank clause${missing.length > 1 ? "s" : ""}).`);
    else add("pass", "Full hypothesis statement.");

    if ((fields.forWhom || "").trim().toLowerCase().match(/^(users?|customers?|everyone|stakeholders)$/)) {
      add("fail", "Customer clause is generic. Epics need a specific beneficiary.");
    }
    if ((fields.that || "").trim() && !MEASURE_HINTS.test(fields.that)) add("warn", "The benefit ('that...') isn't measurable as written.");
    if (!(fields.leadingIndicators || "").trim()) add("fail", "No leading indicators. Without them, you can't tell early whether the hypothesis is working.");
    else add("pass", "Leading indicators defined.");
    if (!(fields.mvp || "").trim()) add("warn", "No MVP defined. What's the smallest test of this hypothesis?");
    else add("pass", "MVP defined.");
  }

  if (vagueHits.length) add("warn", `Vague language: ${vagueHits.slice(0, 4).map((w) => `"${w}"`).join(", ")}${vagueHits.length > 4 ? "…" : ""}. Replace with specifics or numbers.`);

  const fails = findings.filter((f) => f.severity === "fail").length;
  const warns = findings.filter((f) => f.severity === "warn").length;
  let score = 100 - fails * 25 - warns * 10;
  score = Math.max(0, Math.min(100, score));
  const band = score >= 80 ? "Workshop-ready" : score >= 50 ? "Workable" : "Needs coaching";
  return { findings, score, band };
}

// ── Assemble the card text ───────────────────────────────────────────────────
function assembleText(type, fields, ac) {
  const realAC = ac.filter((a) => a.trim());
  if (type === "epic") {
    const f = fields;
    let s = `For ${f.forWhom || "____"} who ${f.who || "____"}, the ${f.the || "____"} is a ${f.isA || "____"} that ${f.that || "____"}. Unlike ${f.unlike || "____"}, our solution ${f.ourSolution || "____"}.`;
    if (f.leadingIndicators?.trim()) s += `\n\nLeading indicators: ${f.leadingIndicators}`;
    if (f.mvp?.trim()) s += `\n\nMVP: ${f.mvp}`;
    return s;
  }
  if (type === "story") {
    let s = `As a ${fields.persona || "____"}, I want ${fields.want || "____"}${fields.soThat?.trim() ? `, so that ${fields.soThat}` : ""}.`;
    if (realAC.length) s += `\n\nAcceptance criteria:\n${realAC.map((a) => `• ${a}`).join("\n")}`;
    return s;
  }
  let s = `${fields.name || "Untitled"}\n\n${fields.description ? fields.description + "\n\n" : ""}Benefit hypothesis: ${fields.benefitHypothesis || "____"}`;
  if (realAC.length) s += `\n\nAcceptance criteria:\n${realAC.map((a) => `• ${a}`).join("\n")}`;
  return s;
}

function fieldTone(type, key, value, ac = []) {
  const text = (value || "").trim();
  const lower = text.toLowerCase();
  if (key === "acceptanceCriteria") {
    const realAC = ac.filter((item) => item.trim());
    if (!realAC.length) return "fail";
    if (type === "story" && realAC.every((item) => !/given|when|then/i.test(item))) return "warn";
    if ((type === "feature" || type === "capability") && realAC.length === 1) return "warn";
    return "pass";
  }
  if (!text) return "fail";
  if (VAGUE.some((word) => new RegExp(`\\b${word}\\b`).test(lower))) return "warn";

  if (type === "story") {
    if (key === "persona" && ["user", "users", "a user", "the user", "customer"].includes(lower)) return "fail";
    if (key === "want" && TECH_VERBS.test(text)) return "warn";
    return "pass";
  }

  if (type === "feature" || type === "capability") {
    if (key === "benefitHypothesis" && !MEASURE_HINTS.test(text)) return "warn";
    if (key === "name" && (TECH_VERBS.test(text) || /database|refactor|api|schema/i.test(text))) return "warn";
    if (type === "capability" && key === "description" && !/art|train|team/i.test(text)) return "warn";
    return "pass";
  }

  if (type === "epic") {
    if (key === "forWhom" && /^(users?|customers?|everyone|stakeholders)$/.test(lower)) return "fail";
    if (key === "that" && !MEASURE_HINTS.test(text)) return "warn";
    if (key === "mvp") return "pass";
    if (key === "leadingIndicators") return MEASURE_HINTS.test(text) ? "pass" : "warn";
  }

  return "pass";
}

const HIGHLIGHT_STYLE = {
  fail: { color: "#C0452C", background: "rgba(192, 69, 44, 0.14)", border: "rgba(192, 69, 44, 0.5)" },
  warn: { color: "#9A6B00", background: "rgba(217, 162, 27, 0.18)", border: "rgba(217, 162, 27, 0.55)" },
  pass: { color: "#2F7047", background: "rgba(62, 142, 90, 0.14)", border: "rgba(62, 142, 90, 0.5)" },
};

function HighlightedText({ children, tone }) {
  const style = HIGHLIGHT_STYLE[tone];
  return (
    <span
      title={tone === "pass" ? "Looks strong" : tone === "warn" ? "Needs discussion" : "Needs coaching"}
      style={{
        color: style.color,
        background: style.background,
        borderBottom: `2px solid ${style.border}`,
        borderRadius: 3,
        padding: "0 3px",
        boxDecorationBreak: "clone",
        WebkitBoxDecorationBreak: "clone",
      }}
    >
      {children || "____"}
    </span>
  );
}

function HighlightLegend({ compact = false }) {
  return (
    <div className="sw-no-print" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", fontSize: compact ? 10.5 : 11, color: "#6B675C", marginTop: 14 }}>
      {[
        ["pass", "OK"],
        ["warn", "Discuss"],
        ["fail", "Coach"],
      ].map(([tone, label]) => (
        <span key={tone} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
          <span style={{ width: 8, height: 8, borderRadius: "50%", background: HIGHLIGHT_STYLE[tone].color }} />
          {label}
        </span>
      ))}
    </div>
  );
}

function renderHighlightedCard(type, fields, ac) {
  const realAC = ac.filter((item) => item.trim());
  const h = (key, value) => <HighlightedText tone={fieldTone(type, key, value, ac)}>{value || "____"}</HighlightedText>;

  if (type === "epic") {
    return (
      <>
        For {h("forWhom", fields.forWhom)} who {h("who", fields.who)}, the {h("the", fields.the)} is a {h("isA", fields.isA)} that {h("that", fields.that)}. Unlike {h("unlike", fields.unlike)}, our solution {h("ourSolution", fields.ourSolution)}.
        {(fields.leadingIndicators?.trim() || fields.mvp?.trim()) && "\n\n"}
        {fields.leadingIndicators?.trim() && <>Leading indicators: {h("leadingIndicators", fields.leadingIndicators)}</>}
        {fields.leadingIndicators?.trim() && fields.mvp?.trim() && "\n\n"}
        {fields.mvp?.trim() && <>MVP: {h("mvp", fields.mvp)}</>}
      </>
    );
  }

  if (type === "story") {
    return (
      <>
        As a {h("persona", fields.persona)}, I want {h("want", fields.want)}{fields.soThat?.trim() ? <>, so that {h("soThat", fields.soThat)}</> : <> {h("soThat", "")}</>}.
        {realAC.length ? (
          <>
            {"\n\n"}Acceptance criteria:
            {"\n"}{realAC.map((item, index) => (
              <span key={`${item}-${index}`}>• <HighlightedText tone={fieldTone(type, "acceptanceCriteria", item, [item])}>{item}</HighlightedText>{index < realAC.length - 1 ? "\n" : ""}</span>
            ))}
          </>
        ) : null}
      </>
    );
  }

  return (
    <>
      {h("name", fields.name || "Untitled")}
      {"\n\n"}
      {fields.description ? <>{h("description", fields.description)}{"\n\n"}</> : null}
      Benefit hypothesis: {h("benefitHypothesis", fields.benefitHypothesis)}
      {realAC.length ? (
        <>
          {"\n\n"}Acceptance criteria:
          {"\n"}{realAC.map((item, index) => (
            <span key={`${item}-${index}`}>• <HighlightedText tone={fieldTone(type, "acceptanceCriteria", item, [item])}>{item}</HighlightedText>{index < realAC.length - 1 ? "\n" : ""}</span>
          ))}
        </>
      ) : null}
    </>
  );
}

function artifactTitle(type, fields) {
  if (type === "story") return fields.want || fields.persona || "Untitled story";
  if (type === "epic") return fields.the || fields.forWhom || "Untitled epic";
  return fields.name || `Untitled ${TYPE_META[type].label.toLowerCase()}`;
}

function markdownForArtifact(type, fields, ac, lint) {
  const title = artifactTitle(type, fields);
  const realAC = ac.filter((a) => a.trim());
  const sections = [`# ${TYPE_META[type].label}: ${title}`, "", assembleText(type, fields, ac)];
  if (!realAC.length && type !== "epic") sections.push("", "## Acceptance Criteria", "_None yet._");
  sections.push("", "## Quality Check", `Score: ${lint.score} (${lint.band})`);
  if (lint.findings.length) {
    sections.push("", ...lint.findings.map((f) => `- ${f.severity.toUpperCase()}: ${f.text}`));
  }
  return `${sections.join("\n")}\n`;
}

function codingExportMarkdown(groups, options = {}) {
  const lines = [
    "# Backlog Coach Export for Coding AI",
    "",
    "Use this backlog to build a working prototype. Treat backlog artifacts as product intent, not as final implementation detail. Prefer the smallest coherent prototype that demonstrates the core workflow.",
    "",
    "## Build Guidance",
    "",
    "- Build an actual usable prototype, not a marketing page.",
    "- Preserve the user value and acceptance criteria captured in the backlog.",
    "- Bias toward simple architecture, clear screens, and compartmentalized implementation steps.",
    "- If there are conflicts between artifacts, call them out before implementing.",
    "- Do not invent high-risk scope beyond the backlog without asking.",
    "",
  ];

  groups.forEach((group) => {
    lines.push(`## ${group.title}`, "");
    group.items.forEach((draft) => {
      const meta = TYPE_META[draft.type];
      lines.push(`### ${meta.label}: ${draft.title}`, "");
      lines.push(assembleText(draft.type, draft.fields || {}, draft.ac || []), "");
      if ((draft.ac || []).filter((item) => item.trim()).length) {
        lines.push("Acceptance criteria:", "");
        (draft.ac || []).filter((item) => item.trim()).forEach((item) => lines.push(`- ${item}`));
        lines.push("");
      }
    });
  });

  if (options.mvpBreakdown?.trim()) {
    lines.push("## MVP Breakdown", "");
    lines.push(options.mvpBreakdown.trim(), "");
  }

  lines.push("## Required Clarification Behavior", "");
  lines.push('If the AI is not clear on the requirements from the backlog it should "Interview me to find the real goal of this project. Bias toward small, compartmentalized specs. Make me verify key decisions explicitly so nothing is missed. Ask me each question one at a time."');
  return `${lines.join("\n")}\n`;
}

function safeFileName(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70) || "backlog-coach-artifact";
}

function downloadText(filename, text, type = "text/markdown") {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

const INTAKE_DEFAULTS = {
  productName: "",
  description: "",
  users: "",
  features: "",
  expectations: "",
  nfrs: "",
  artScope: "single",
  artNames: "",
};

function splitIdeas(value, fallback = []) {
  const ideas = (value || "")
    .split(/\n|;|,/)
    .map((item) => item.trim().replace(/^[-*]\s*/, ""))
    .filter(Boolean);
  return ideas.length ? ideas : fallback;
}

function firstSentence(value, fallback) {
  const text = (value || "").trim();
  if (!text) return fallback;
  return text.split(/[.!?]\s/)[0].trim() || fallback;
}

function cleanPhrase(value, fallback) {
  return (value || "").trim().replace(/[.!?]+$/, "") || fallback;
}

function makeDraft(type, fields, ac, titlePrefix = "", metadata = {}) {
  const lint = lintArtifact(type, fields, ac);
  return {
    id: crypto.randomUUID(),
    type,
    fields,
    ac,
    score: lint.score,
    band: lint.band,
    title: `${titlePrefix}${artifactTitle(type, fields)}`,
    updatedAt: new Date().toISOString(),
    ...metadata,
  };
}

function deriveBacklogTitle(intake) {
  const named = cleanPhrase(intake.productName, "");
  if (named) return `${named} starter backlog`;
  const fromDescription = firstSentence(intake.description, "");
  if (fromDescription) return `${cleanPhrase(fromDescription, "Starter")} backlog`;
  const firstFeature = splitIdeas(intake.features, ["Starter"])[0];
  return `${cleanPhrase(firstFeature, "Starter")} backlog`;
}

function generateStarterBacklog(intake) {
  const productName = cleanPhrase(intake.productName, "New product");
  const backlogTitle = deriveBacklogTitle(intake);
  const backlogId = crypto.randomUUID();
  const metadata = { backlogId, backlogTitle };
  const beneficiary = cleanPhrase(firstSentence(intake.users, "target users"), "target users").toLowerCase();
  const purpose = cleanPhrase(firstSentence(intake.description, "solve the stated mission problem"), "solve the stated mission problem");
  const outcomes = splitIdeas(intake.expectations, ["reduce manual coordination by 30%", "complete a pilot within one PI"]);
  const features = splitIdeas(intake.features, ["guided workflow", "status dashboard", "role-based notifications"]);
  const nfrs = splitIdeas(intake.nfrs, ["accessible in current Chrome and Edge", "usable without runtime network dependencies"]);
  const artNames = splitIdeas(intake.artNames, ["Planning ART", "Delivery ART"]);
  const multipleArts = intake.artScope === "multiple";
  const drafts = [];

  drafts.push(makeDraft("epic", {
    forWhom: beneficiary,
    who: `need ${purpose.toLowerCase()}`,
    the: productName,
    isA: "mission workflow support tool",
    that: outcomes[0] || "reduces manual effort by 30%",
    unlike: "today's manual documents, meetings, and status updates",
    ourSolution: `provides ${features.slice(0, 2).join(" and ").toLowerCase() || "a guided workflow"}`,
    leadingIndicators: `${outcomes[1] || "pilot feedback collected within one PI"}; 3 representative users validate the workflow`,
    mvp: `${features[0] || "Core workflow"} for one representative user group`,
  }, [], "Starter: ", metadata));

  if (multipleArts) {
    drafts.push(makeDraft("capability", {
      name: `${productName} cross-ART coordination`,
      description: `Enable ${artNames.slice(0, 2).join(" and ")} to coordinate ${features[0]?.toLowerCase() || "the workflow"} with shared visibility and handoffs.`,
      benefitHypothesis: `${artNames[0]} and ${artNames[1] || "partner ART"} reduce handoff delays by 30% within one PI.`,
    }, [
      `Users on ${artNames[0]} can see current workflow status`,
      `${artNames[1] || "Partner ART"} receives clear handoff information`,
      "Cross-ART status changes are auditable",
    ], "Starter: ", metadata));
  }

  features.slice(0, 4).forEach((feature, index) => {
    const name = cleanPhrase(feature, `Starter feature ${index + 1}`);
    drafts.push(makeDraft("feature", {
      name,
      benefitHypothesis: `${beneficiary} can use ${name.toLowerCase()} to ${purpose.toLowerCase()}, reducing manual follow-up by ${index === 0 ? "30%" : "20%"}.`,
    }, [
      `${name} is visible to the intended role`,
      "The user can complete the primary action without leaving the workflow",
      "The system shows clear success, error, and empty states",
    ], "Starter: ", metadata));
  });

  const storySeeds = features.slice(0, 3);
  storySeeds.forEach((feature) => {
    const featureText = cleanPhrase(feature, "complete the workflow");
    drafts.push(makeDraft("story", {
      persona: beneficiary,
      want: `to use ${featureText.toLowerCase()}`,
      soThat: purpose.toLowerCase(),
    }, [
      `Given I have access, when I open ${featureText.toLowerCase()}, then I can see the information needed to proceed`,
      `Given required information is missing, when I try to continue, then I see what must be fixed`,
    ], "Starter: ", metadata));
  });

  nfrs.slice(0, 2).forEach((nfr) => {
    const nfrText = cleanPhrase(nfr, "meet the non-functional requirement");
    drafts.push(makeDraft("story", {
      persona: "system owner",
      want: `to verify ${nfrText.toLowerCase()}`,
      soThat: "the product is acceptable for the operating environment",
    }, [
      `Given the product is ready for review, when ${nfrText.toLowerCase()} is checked, then evidence is recorded`,
      "Given evidence is missing, when the review runs, then the gap is visible",
    ], "Starter: ", metadata));
  });

  return { backlogTitle, drafts };
}

function parseAIBacklog(text, intake) {
  const trimmed = (text || "").trim();
  const jsonText = trimmed.startsWith("{")
    ? trimmed
    : trimmed.slice(trimmed.indexOf("{"), trimmed.lastIndexOf("}") + 1);
  const parsed = JSON.parse(jsonText);
  const backlogTitle = cleanPhrase(parsed.backlogTitle, deriveBacklogTitle(intake));
  const backlogId = crypto.randomUUID();
  const metadata = { backlogId, backlogTitle, generatedBy: "ai" };
  const artifacts = Array.isArray(parsed.artifacts) ? parsed.artifacts : [];
  const allowed = new Set(["epic", "capability", "feature", "story"]);
  const drafts = artifacts
    .filter((artifact) => allowed.has(artifact.type))
    .map((artifact) => makeDraft(artifact.type, artifact.fields || {}, Array.isArray(artifact.ac) ? artifact.ac : [], "AI starter: ", metadata));

  if (!drafts.length) throw new Error("AI did not return any usable backlog artifacts.");
  return { backlogTitle, drafts };
}

function addBacklogSource(drafts, source) {
  return drafts.map((draft) => ({ ...draft, generatedBy: source }));
}

const LIBRARY_KEY = "storywright.library.v1";
const SETTINGS_KEY = "storywright.aiSettings.v1";
const API_KEY_KEY = "storywright.aiApiKey.v1";

// ─────────────────────────────────────────────────────────────────────────────
export default function Storywright() {
  const [type, setType] = useState("story");
  const [allFields, setAllFields] = useState({ epic: {}, capability: {}, feature: {}, story: {} });
  const [allAC, setAllAC] = useState({ epic: [], capability: [""], feature: ["", ""], story: ["", ""] });
  const [workshop, setWorkshop] = useState(false);
  const [showQualityCheck, setShowQualityCheck] = useState(true);
  const [showExamples, setShowExamples] = useState(false);
  const [showGettingStarted, setShowGettingStarted] = useState(false);
  const [showLibrary, setShowLibrary] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [library, setLibrary] = useState(() => loadJSON(LIBRARY_KEY, []));
  const [intake, setIntake] = useState(INTAKE_DEFAULTS);
  const [generationMode, setGenerationMode] = useState("local");
  const [generationStatus, setGenerationStatus] = useState("idle");
  const [showAiCuiWarning, setShowAiCuiWarning] = useState(false);
  const [generatedSummary, setGeneratedSummary] = useState("");
  const [currentId, setCurrentId] = useState(null);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [saveDestination, setSaveDestination] = useState("outside");
  const [newBacklogTitle, setNewBacklogTitle] = useState("");
  const [showCodingExportDialog, setShowCodingExportDialog] = useState(false);
  const [codingExportMode, setCodingExportMode] = useState("none");
  const [manualMvpBreakdown, setManualMvpBreakdown] = useState("");
  const [codingExportStatus, setCodingExportStatus] = useState("idle");
  const [codingExportMessage, setCodingExportMessage] = useState("");
  const [showCodingAiWarning, setShowCodingAiWarning] = useState(false);
  const [backlogDeleteTarget, setBacklogDeleteTarget] = useState(null);
  const [settings, setSettings] = useState(() => ({ ...DEFAULT_AI_SETTINGS, ...loadJSON(SETTINGS_KEY, {}) }));
  const [sessionApiKey, setSessionApiKey] = useState("");
  const [ai, setAi] = useState({ status: "idle", text: "" });
  const [copied, setCopied] = useState(false);
  const [mdCopied, setMdCopied] = useState(false);

  const fields = allFields[type];
  const ac = allAC[type];
  const meta = TYPE_META[type];
  const defs = FIELD_DEFS[type];
  const lint = lintArtifact(type, fields, ac);
  const cardText = assembleText(type, fields, ac);
  const hasContent = Object.values(fields).some((v) => (v || "").trim());
  const title = artifactTitle(type, fields);
  const markdown = markdownForArtifact(type, fields, ac, lint);
  const effectiveApiKey = settings.rememberKey ? localStorage.getItem(API_KEY_KEY) || "" : sessionApiKey;
  const libraryGroups = library.reduce((groups, draft) => {
    const key = draft.backlogId || "individual-drafts";
    if (!groups.has(key)) {
      groups.set(key, {
        id: key,
        title: draft.backlogTitle || "Individual drafts",
        generated: Boolean(draft.backlogId),
        items: [],
      });
    }
    groups.get(key).items.push(draft);
    return groups;
  }, new Map());
  const backlogGroups = Array.from(libraryGroups.values()).filter((group) => group.id !== "individual-drafts");

  useEffect(() => {
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(library));
  }, [library]);

  useEffect(() => {
    const settingsForStorage = { ...settings };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settingsForStorage));
  }, [settings]);

  useEffect(() => {
    setShowQualityCheck(!workshop);
  }, [workshop]);

  const setField = (k, v) => setAllFields((p) => ({ ...p, [type]: { ...p[type], [k]: v } }));
  const setACItem = (i, v) => setAllAC((p) => ({ ...p, [type]: p[type].map((a, j) => (j === i ? v : a)) }));
  const addAC = () => setAllAC((p) => ({ ...p, [type]: [...p[type], ""] }));
  const removeAC = (i) => setAllAC((p) => ({ ...p, [type]: p[type].filter((_, j) => j !== i) }));
  const setIntakeField = (key, value) => setIntake((prev) => ({ ...prev, [key]: value }));

  const loadExample = (kind) => {
    const ex = EXAMPLES[type][kind];
    setAllFields((p) => ({ ...p, [type]: { ...ex.fields } }));
    setAllAC((p) => ({ ...p, [type]: ex.ac ? [...ex.ac] : type === "epic" ? [] : [""] }));
    setShowExamples(false);
    setCurrentId(null);
    setAi({ status: "idle", text: "" });
  };

  const clearAll = () => {
    setAllFields((p) => ({ ...p, [type]: {} }));
    setAllAC((p) => ({ ...p, [type]: type === "epic" ? [] : ["", ""] }));
    setCurrentId(null);
    setShowSaveDialog(false);
    setAi({ status: "idle", text: "" });
  };

  const copyCard = async () => {
    try {
      await navigator.clipboard.writeText(cardText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (e) { /* clipboard unavailable */ }
  };

  const copyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setMdCopied(true);
      setTimeout(() => setMdCopied(false), 1500);
    } catch (e) { /* clipboard unavailable */ }
  };

  const openSaveDialog = () => {
    const existing = currentId ? library.find((item) => item.id === currentId) : null;
    setSaveDestination(existing?.backlogId || "outside");
    setNewBacklogTitle(existing?.backlogTitle || `${title} backlog`);
    setShowSaveDialog(true);
  };

  const saveDraft = () => {
    const now = new Date().toISOString();
    const existing = currentId ? library.find((item) => item.id === currentId) : null;
    const selectedGroup = backlogGroups.find((group) => group.id === saveDestination);
    const createNewGroup = saveDestination === "new";
    const saveOutside = saveDestination === "outside";
    const backlogId = saveOutside ? undefined : createNewGroup ? crypto.randomUUID() : selectedGroup?.id;
    const backlogTitle = saveOutside ? undefined : createNewGroup ? cleanPhrase(newBacklogTitle, `${title} backlog`) : selectedGroup?.title;
    const draft = {
      id: currentId || crypto.randomUUID(),
      type,
      fields,
      ac,
      score: lint.score,
      band: lint.band,
      title,
      updatedAt: now,
      backlogId,
      backlogTitle,
      generatedBy: existing?.generatedBy,
    };
    setLibrary((items) => [draft, ...items.filter((item) => item.id !== draft.id)]);
    setCurrentId(draft.id);
    setShowSaveDialog(false);
    setShowLibrary(true);
  };

  const loadDraft = (draft) => {
    setType(draft.type);
    setAllFields((p) => ({ ...p, [draft.type]: { ...draft.fields } }));
    setAllAC((p) => ({ ...p, [draft.type]: draft.ac?.length ? [...draft.ac] : draft.type === "epic" ? [] : [""] }));
    setCurrentId(draft.id);
    setShowLibrary(false);
    setShowSaveDialog(false);
    setAi({ status: "idle", text: "" });
  };

  const deleteDraft = (id) => {
    setLibrary((items) => items.filter((item) => item.id !== id));
    if (currentId === id) setCurrentId(null);
  };

  const deleteBacklog = (group) => {
    const ids = new Set(group.items.map((item) => item.id));
    setLibrary((items) => items.filter((item) => !ids.has(item.id)));
    if (currentId && ids.has(currentId)) {
      setCurrentId(null);
      setAllFields((p) => ({ ...p, [type]: {} }));
      setAllAC((p) => ({ ...p, [type]: type === "epic" ? [] : ["", ""] }));
    }
    setBacklogDeleteTarget(null);
  };

  const addGeneratedBacklog = ({ backlogTitle, drafts }) => {
    setLibrary((items) => [...drafts, ...items]);
    setGeneratedSummary(`${drafts.length} starter artifacts added under "${backlogTitle}".`);
    if (drafts[0]) loadDraft(drafts[0]);
    setShowLibrary(true);
  };

  const runBacklogGeneration = async (mode = generationMode) => {
    setGenerationStatus("loading");
    setGeneratedSummary("");
    try {
      if (mode === "ai") {
        const text = await generateBacklogWithAI({ settings, apiKey: effectiveApiKey, intake });
        addGeneratedBacklog(parseAIBacklog(text, intake));
      } else {
        const generated = generateStarterBacklog(intake);
        addGeneratedBacklog({ ...generated, drafts: addBacklogSource(generated.drafts, "local") });
      }
      setGenerationStatus("idle");
    } catch (error) {
      setGenerationStatus("error");
      setGeneratedSummary(error.message || "Could not generate a starter backlog.");
    }
  };

  const generateBacklog = () => {
    if (generationMode === "ai") {
      setShowAiCuiWarning(true);
      return;
    }
    runBacklogGeneration("local");
  };

  const continueAiGeneration = () => {
    setShowAiCuiWarning(false);
    runBacklogGeneration("ai");
  };

  const exportLibrary = () => {
    downloadText(`backlog-coach-library-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), artifacts: library }, null, 2), "application/json");
  };

  const downloadCodingAIExport = (mvpBreakdown = "") => {
    const groups = Array.from(libraryGroups.values());
    downloadText(`backlog-coach-coding-ai-${new Date().toISOString().slice(0, 10)}.md`, codingExportMarkdown(groups, { mvpBreakdown }));
  };

  const openCodingExportDialog = () => {
    setCodingExportMode("none");
    setCodingExportStatus("idle");
    setCodingExportMessage("");
    setShowCodingAiWarning(false);
    setShowCodingExportDialog(true);
  };

  const exportForCodingAI = async (confirmedAi = false) => {
    setCodingExportMessage("");
    if (codingExportMode === "manual") {
      downloadCodingAIExport(manualMvpBreakdown);
      setShowCodingExportDialog(false);
      return;
    }
    if (codingExportMode === "ai") {
      if (!confirmedAi) {
        setShowCodingAiWarning(true);
        return;
      }
      setShowCodingAiWarning(false);
      setCodingExportStatus("loading");
      try {
        const groups = Array.from(libraryGroups.values());
        const baseMarkdown = codingExportMarkdown(groups);
        const mvpBreakdown = await generateMvpBreakdownWithAI({ settings, apiKey: effectiveApiKey, backlogMarkdown: baseMarkdown });
        downloadCodingAIExport(mvpBreakdown);
        setCodingExportStatus("idle");
        setShowCodingExportDialog(false);
      } catch (error) {
        setCodingExportStatus("error");
        setCodingExportMessage(error.message || "Could not generate an AI MVP breakdown.");
      }
      return;
    }
    downloadCodingAIExport();
    setShowCodingExportDialog(false);
  };

  const importLibrary = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const artifacts = Array.isArray(parsed) ? parsed : parsed.artifacts;
      if (!Array.isArray(artifacts)) throw new Error("Invalid Backlog Coach library.");
      setLibrary((items) => {
        const byId = new Map(items.map((item) => [item.id, item]));
        artifacts.forEach((item) => {
          const id = item.id || crypto.randomUUID();
          byId.set(id, { ...item, id });
        });
        return [...byId.values()].sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
      });
    } catch {
      alert("That file does not look like a Backlog Coach library export.");
    } finally {
      event.target.value = "";
    }
  };

  const updateSetting = (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const updateApiKey = (value) => {
    if (settings.rememberKey) localStorage.setItem(API_KEY_KEY, value);
    else setSessionApiKey(value);
  };

  const toggleRememberKey = (checked) => {
    setSettings((prev) => ({ ...prev, rememberKey: checked }));
    if (checked && sessionApiKey) {
      localStorage.setItem(API_KEY_KEY, sessionApiKey);
      setSessionApiKey("");
    }
    if (!checked) {
      localStorage.removeItem(API_KEY_KEY);
    }
  };

  const runAI = async () => {
    setAi({ status: "loading", text: "" });
    try {
      const text = await critiqueArtifact({ settings, apiKey: effectiveApiKey, typeLabel: meta.label, cardText });
      setAi({ status: text ? "done" : "error", text: text || "No response received." });
    } catch (e) {
      setAi({ status: "error", text: e.message || "AI critique unavailable right now. The template and linter work fully offline by design." });
    }
  };

  const sevStyle = { fail: { dot: "#C0452C", label: "Fix" }, warn: { dot: "#D9A21B", label: "Look" }, pass: { dot: "#3E8E5A", label: "OK" } };
  const bandColor = lint.score >= 80 ? "#3E8E5A" : lint.score >= 50 ? "#D9A21B" : "#C0452C";
  const ws = workshop;

  return (
    <div style={{ minHeight: "100vh", background: "#222B38", fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif", color: "#E8EAEE" }}>
      <style>{`
        .sw-input { width:100%; box-sizing:border-box; background:#1A222D; border:1px solid #39455A; border-radius:6px; color:#E8EAEE; padding:10px 12px; font-size:${ws ? "17px" : "14px"}; font-family:inherit; outline:none; transition:border-color .15s; }
        .sw-input:focus { border-color:${meta.color}; }
        .sw-input::placeholder { color:#5A6578; }
        .sw-main { max-width:1200px; margin:0 auto; padding:0 24px 48px; display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:24px; }
        @media (max-width: 860px) { .sw-main { grid-template-columns:1fr; } }
        .sw-settings-grid { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:12px; }
        .sw-intake-grid { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:12px; }
        .sw-library-row { display:grid; grid-template-columns:auto 1fr auto auto; gap:10px; align-items:center; }
        @media (max-width: 640px) {
          .sw-settings-grid { grid-template-columns:1fr; }
          .sw-intake-grid { grid-template-columns:1fr; }
          .sw-library-row { grid-template-columns:auto 1fr; }
          .sw-library-actions { grid-column:1 / -1; justify-self:start; }
        }
        .sw-btn { cursor:pointer; border:none; border-radius:6px; font-family:inherit; font-weight:600; transition:opacity .15s; }
        .sw-btn:hover { opacity:.85; }
        .sw-btn:disabled { opacity:.55; cursor:not-allowed; }
        .sw-btn:focus-visible { outline:2px solid #E8EAEE; outline-offset:2px; }
        .sw-mono { font-family:'SFMono-Regular', Consolas, 'Liberation Mono', monospace; }
        @media (prefers-reduced-motion: reduce) { * { transition:none !important; animation:none !important; } }
        @media print {
          body { background:#fff !important; }
          .sw-no-print { display:none !important; }
          .sw-main { display:block; max-width:none; padding:0; }
          .sw-print-card { transform:none !important; margin:0 !important; }
          .sw-print-card > div { box-shadow:none !important; border:1px solid #bbb; color:#111 !important; }
          .sw-print-panel { display:block !important; background:#fff !important; color:#111 !important; border:0 !important; }
        }
      `}</style>

      {/* Header */}
      <header className="sw-no-print" style={{ padding: "20px 24px 0", maxWidth: 1200, margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
          <div>
            <h1 style={{ fontWeight: 800, fontSize: ws ? 38 : 30, margin: 0 }}>
              Backlog Coach
            </h1>
            <p style={{ margin: "4px 0 0", color: "#9AA5B5", fontSize: ws ? 16 : 13 }}>
              Backlog artifacts, well-formed by construction. Templates and linting run fully offline.
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <button className="sw-btn" onClick={() => setShowGettingStarted(!showGettingStarted)} style={{ background: showGettingStarted ? meta.color : "#1A222D", border: "1px solid #39455A", color: showGettingStarted ? "#FFF" : "#C5CDD9", padding: "8px 12px", fontSize: 12.5 }}>Backlog Wizard</button>
            <button className="sw-btn" onClick={() => setShowLibrary(!showLibrary)} style={{ background: showLibrary ? meta.color : "#1A222D", border: "1px solid #39455A", color: showLibrary ? "#FFF" : "#C5CDD9", padding: "8px 12px", fontSize: 12.5 }}>Library ({library.length})</button>
            <button className="sw-btn" onClick={() => setShowSettings(!showSettings)} style={{ background: showSettings ? meta.color : "#1A222D", border: "1px solid #39455A", color: showSettings ? "#FFF" : "#C5CDD9", padding: "8px 12px", fontSize: 12.5 }}>Settings</button>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "#9AA5B5", cursor: "pointer", userSelect: "none" }}>
              <input type="checkbox" checked={workshop} onChange={(e) => setWorkshop(e.target.checked)} style={{ accentColor: meta.color, width: 16, height: 16 }} />
              Workshop mode <span style={{ color: "#5A6578" }}>(big type + teaching tips)</span>
            </label>
          </div>
        </div>

        {showGettingStarted && (
          <div style={{ background: "#1A222D", border: "1px solid #39455A", borderTop: "3px solid #7A8FA8", borderRadius: 8, padding: 16, marginTop: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start", flexWrap: "wrap", marginBottom: 14 }}>
              <div>
                <strong>Backlog Wizard</strong>
                <p style={{ color: "#9AA5B5", fontSize: 12.5, margin: "6px 0 0", maxWidth: 720 }}>
                  Describe the product in workshop language, then generate a starter backlog into the library. Treat the output as coaching material, not final scope.
                </p>
                <p style={{ color: "#7E8A9B", fontSize: 12, margin: "5px 0 0", maxWidth: 720 }}>
                  Local generation is rule-based and runs on this machine. AI generation is optional and sends these intake fields to your configured endpoint.
                </p>
              </div>
              <button
                className="sw-btn"
                onClick={generateBacklog}
                disabled={generationStatus === "loading" || (!intake.description.trim() && !intake.features.trim())}
                style={{ background: meta.color, color: "#FFF", padding: "9px 14px", fontSize: 13 }}
              >
                {generationStatus === "loading" ? "Generating..." : generationMode === "ai" ? "Generate with AI" : "Generate locally"}
              </button>
            </div>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "stretch", marginBottom: 12 }}>
              <label style={{ flex: "1 1 220px", display: "flex", gap: 8, alignItems: "flex-start", background: generationMode === "local" ? "#283445" : "#222B38", border: "1px solid #39455A", borderRadius: 8, padding: 10, color: "#D6DBE3", fontSize: 13 }}>
                <input type="radio" name="generationMode" checked={generationMode === "local"} onChange={() => { setGenerationMode("local"); setShowAiCuiWarning(false); }} style={{ accentColor: meta.color, marginTop: 2 }} />
                <span><strong>Local</strong><br /><span style={{ color: "#9AA5B5", fontSize: 12 }}>Fast, deterministic, no network call.</span></span>
              </label>
              <label style={{ flex: "1 1 260px", display: "flex", gap: 8, alignItems: "flex-start", background: generationMode === "ai" ? "#283445" : "#222B38", border: "1px solid #39455A", borderRadius: 8, padding: 10, color: "#D6DBE3", fontSize: 13 }}>
                <input type="radio" name="generationMode" checked={generationMode === "ai"} onChange={() => setGenerationMode("ai")} style={{ accentColor: meta.color, marginTop: 2 }} />
                <span><strong>AI</strong><br /><span style={{ color: "#9AA5B5", fontSize: 12 }}>Uses Settings. Sends intake text to the configured endpoint.</span></span>
              </label>
            </div>

            {generationMode === "ai" && (
              <div style={{ position: "relative", background: "#222B38", border: "1px dashed #5A6578", borderRadius: 8, padding: 10, color: settings.enabled && effectiveApiKey ? "#C5CDD9" : "#D9A21B", fontSize: 12.5, marginBottom: 12 }}>
                {settings.enabled && effectiveApiKey ? "AI generation will send the Backlog Wizard fields to your configured endpoint. Review generated artifacts before using them." : "AI generation requires AI to be enabled and an API key in Settings."}
                {showAiCuiWarning && (
                  <div role="dialog" aria-modal="true" aria-labelledby="ai-cui-warning-title" style={{ position: "absolute", zIndex: 20, top: "calc(100% + 8px)", right: 0, width: "min(420px, 100%)", background: "#111821", border: "1px solid #D9A21B", borderRadius: 8, boxShadow: "0 16px 40px rgba(0,0,0,0.45)", padding: 16, color: "#E8EAEE" }}>
                    <div id="ai-cui-warning-title" style={{ fontWeight: 800, color: "#F0C45A", marginBottom: 8 }}>Check data sensitivity before using AI</div>
                    <div style={{ fontSize: 13, lineHeight: 1.5, color: "#D6DBE3", marginBottom: 12 }}>
                      Do not send CUI, classified, export-controlled, proprietary, or higher-sensitivity information to AI. Continuing will send the Backlog Wizard fields to the configured endpoint.
                    </div>
                    <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
                      <button className="sw-btn" onClick={() => setShowAiCuiWarning(false)} style={{ background: "transparent", border: "1px solid #39455A", color: "#C5CDD9", padding: "7px 12px", fontSize: 12.5 }}>Cancel</button>
                      <button className="sw-btn" onClick={continueAiGeneration} style={{ background: "#D9A21B", color: "#111821", padding: "7px 12px", fontSize: 12.5 }}>Continue</button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="sw-intake-grid">
              <label style={{ fontSize: 12, color: "#9AA5B5" }}>
                Product or capability name
                <input className="sw-input" value={intake.productName} placeholder="Installation Exercise Planner" onChange={(e) => setIntakeField("productName", e.target.value)} />
              </label>
              <label style={{ fontSize: 12, color: "#9AA5B5" }}>
                Primary users or customers
                <input className="sw-input" value={intake.users} placeholder="exercise facilitators, installation emergency managers" onChange={(e) => setIntakeField("users", e.target.value)} />
              </label>
              <label style={{ fontSize: 12, color: "#9AA5B5", gridColumn: "1 / -1" }}>
                What are you building?
                <textarea className="sw-input" rows={3} value={intake.description} placeholder="A browser-based tool that helps facilitators plan tabletop exercises, schedule injects, and capture after-action observations." onChange={(e) => setIntakeField("description", e.target.value)} />
              </label>
              <label style={{ fontSize: 12, color: "#9AA5B5" }}>
                Features or behaviors
                <textarea className="sw-input" rows={4} value={intake.features} placeholder={"Scenario builder\nInject timeline\nParticipant notifications\nAfter-action log"} onChange={(e) => setIntakeField("features", e.target.value)} />
              </label>
              <label style={{ fontSize: 12, color: "#9AA5B5" }}>
                Outcomes and expectations
                <textarea className="sw-input" rows={4} value={intake.expectations} placeholder={"cut exercise prep from 2 weeks to 3 days\npilot with 2 installations by end of PI"} onChange={(e) => setIntakeField("expectations", e.target.value)} />
              </label>
              <label style={{ fontSize: 12, color: "#9AA5B5" }}>
                Non-functional requirements
                <textarea className="sw-input" rows={4} value={intake.nfrs} placeholder={"runs from a single HTML file\nworks in Chrome and Edge\nno telemetry\nusable on a projector"} onChange={(e) => setIntakeField("nfrs", e.target.value)} />
              </label>
              <div style={{ fontSize: 12, color: "#9AA5B5", background: "#222B38", border: "1px solid #39455A", borderRadius: 8, padding: 12 }}>
                <div style={{ fontWeight: 700, color: "#C5CDD9", marginBottom: 8 }}>ART scope</div>
                <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8, color: "#D6DBE3" }}>
                  <input type="radio" name="artScope" checked={intake.artScope === "single"} onChange={() => setIntakeField("artScope", "single")} style={{ accentColor: meta.color }} />
                  One ART or team
                </label>
                <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 10, color: "#D6DBE3" }}>
                  <input type="radio" name="artScope" checked={intake.artScope === "multiple"} onChange={() => setIntakeField("artScope", "multiple")} style={{ accentColor: meta.color }} />
                  More than one ART
                </label>
                {intake.artScope === "multiple" && (
                  <input className="sw-input" value={intake.artNames} placeholder="Planning ART, Assessment ART" onChange={(e) => setIntakeField("artNames", e.target.value)} />
                )}
              </div>
            </div>

            {generatedSummary && (
              <div style={{ marginTop: 12, color: generationStatus === "error" ? "#D9A21B" : "#7FC08F", fontSize: 13 }}>{generatedSummary}</div>
            )}
          </div>
        )}

        {showLibrary && (
          <div style={{ background: "#1A222D", border: "1px solid #39455A", borderRadius: 8, padding: 16, marginTop: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap", marginBottom: 12 }}>
              <strong>Artifact library</strong>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button className="sw-btn" onClick={exportLibrary} disabled={!library.length} style={{ background: "#283445", color: "#C5CDD9", padding: "7px 12px", fontSize: 12 }}>Export JSON</button>
                <button className="sw-btn" onClick={openCodingExportDialog} disabled={!library.length} style={{ background: "#283445", color: "#C5CDD9", padding: "7px 12px", fontSize: 12 }}>Export for Coding AI</button>
                <label className="sw-btn" style={{ background: "#283445", color: "#C5CDD9", padding: "7px 12px", fontSize: 12 }}>
                  Import JSON
                  <input type="file" accept="application/json,.json" onChange={importLibrary} style={{ display: "none" }} />
                </label>
              </div>
            </div>
            {showCodingExportDialog && (
              <div role="dialog" aria-modal="true" aria-labelledby="coding-export-title" style={{ background: "#222B38", border: "1px solid #39455A", borderRadius: 8, padding: 14, marginBottom: 14, position: "relative" }}>
                <div id="coding-export-title" style={{ fontWeight: 800, marginBottom: 8 }}>Export for Coding AI</div>
                <div style={{ color: "#9AA5B5", fontSize: 12.5, lineHeight: 1.45, marginBottom: 12 }}>Choose whether to include an MVP breakout in the Markdown export.</div>

                <label style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "8px 0", color: "#D6DBE3", fontSize: 13 }}>
                  <input type="radio" name="codingExportMode" checked={codingExportMode === "none"} onChange={() => { setCodingExportMode("none"); setShowCodingAiWarning(false); }} style={{ accentColor: meta.color, marginTop: 2 }} />
                  <span><strong>No MVP breakout</strong><br /><span style={{ color: "#9AA5B5", fontSize: 12 }}>Export the backlog as-is for coding.</span></span>
                </label>

                <label style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "8px 0", color: "#D6DBE3", fontSize: 13 }}>
                  <input type="radio" name="codingExportMode" checked={codingExportMode === "manual"} onChange={() => { setCodingExportMode("manual"); setShowCodingAiWarning(false); }} style={{ accentColor: meta.color, marginTop: 2 }} />
                  <span style={{ flex: 1 }}>
                    <strong>Break out MVPs manually</strong><br />
                    <span style={{ color: "#9AA5B5", fontSize: 12 }}>Enter plain text such as MVP 1 - features, MVP 2 - features.</span>
                    {codingExportMode === "manual" && (
                      <textarea className="sw-input" rows={5} value={manualMvpBreakdown} placeholder={"MVP 1 - login, backlog list, save drafts\nMVP 2 - AI generation and export\nMVP 3 - polish and print view"} onChange={(e) => setManualMvpBreakdown(e.target.value)} style={{ marginTop: 8 }} />
                    )}
                  </span>
                </label>

                <label style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "8px 0", color: "#D6DBE3", fontSize: 13 }}>
                  <input type="radio" name="codingExportMode" checked={codingExportMode === "ai"} onChange={() => setCodingExportMode("ai")} style={{ accentColor: meta.color, marginTop: 2 }} />
                  <span><strong>Have AI break into MVPs</strong><br /><span style={{ color: "#9AA5B5", fontSize: 12 }}>Uses Settings and sends the backlog content to the configured endpoint.</span></span>
                </label>

                {codingExportMode === "ai" && (
                  <div style={{ background: "#111821", border: "1px dashed #5A6578", borderRadius: 8, padding: 10, color: settings.enabled && effectiveApiKey ? "#C5CDD9" : "#D9A21B", fontSize: 12.5, marginTop: 8 }}>
                    {settings.enabled && effectiveApiKey ? "AI MVP breakout will send the backlog export content to your configured endpoint." : "AI MVP breakout requires AI to be enabled and an API key in Settings."}
                  </div>
                )}

                {showCodingAiWarning && (
                  <div role="dialog" aria-modal="true" aria-labelledby="coding-ai-warning-title" style={{ position: "absolute", zIndex: 20, right: 14, bottom: 58, width: "min(440px, calc(100% - 28px))", background: "#111821", border: "1px solid #D9A21B", borderRadius: 8, boxShadow: "0 16px 40px rgba(0,0,0,0.45)", padding: 16, color: "#E8EAEE" }}>
                    <div id="coding-ai-warning-title" style={{ fontWeight: 800, color: "#F0C45A", marginBottom: 8 }}>Check data sensitivity before using AI</div>
                    <div style={{ fontSize: 13, lineHeight: 1.5, color: "#D6DBE3", marginBottom: 12 }}>
                      Do not send CUI, classified, export-controlled, proprietary, or higher-sensitivity information to AI. Continuing will send the backlog content to the configured endpoint to create an MVP breakout.
                    </div>
                    <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
                      <button className="sw-btn" onClick={() => setShowCodingAiWarning(false)} style={{ background: "transparent", border: "1px solid #39455A", color: "#C5CDD9", padding: "7px 12px", fontSize: 12.5 }}>Cancel</button>
                      <button className="sw-btn" onClick={() => exportForCodingAI(true)} style={{ background: "#D9A21B", color: "#111821", padding: "7px 12px", fontSize: 12.5 }}>Continue</button>
                    </div>
                  </div>
                )}

                {codingExportMessage && (
                  <div style={{ color: codingExportStatus === "error" ? "#D9A21B" : "#7FC08F", fontSize: 12.5, marginTop: 10 }}>{codingExportMessage}</div>
                )}

                <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12 }}>
                  <button className="sw-btn" onClick={() => setShowCodingExportDialog(false)} style={{ background: "transparent", border: "1px solid #39455A", color: "#C5CDD9", padding: "7px 12px", fontSize: 12.5 }}>Cancel</button>
                  <button className="sw-btn" onClick={() => exportForCodingAI(false)} disabled={codingExportStatus === "loading"} style={{ background: meta.color, color: "#FFF", padding: "7px 12px", fontSize: 12.5 }}>{codingExportStatus === "loading" ? "Exporting..." : "Export Markdown"}</button>
                </div>
              </div>
            )}
            {library.length ? Array.from(libraryGroups.values()).map((group) => (
              <div key={group.id} style={{ borderTop: "1px solid #283445", paddingTop: 10, marginTop: 10, position: "relative" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline", flexWrap: "wrap", marginBottom: 2 }}>
                  <div style={{ fontWeight: 700, color: group.generated ? "#E8EAEE" : "#9AA5B5" }}>{group.title}</div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <div className="sw-mono" style={{ color: "#7E8A9B", fontSize: 11 }}>{group.items.length} artifact{group.items.length === 1 ? "" : "s"}</div>
                    {group.id !== "individual-drafts" && (
                      <button className="sw-btn" onClick={() => setBacklogDeleteTarget(group)} style={{ background: "transparent", border: "1px solid #5A3030", color: "#D08A7A", padding: "4px 8px", fontSize: 11.5 }}>Delete backlog</button>
                    )}
                  </div>
                </div>
                {backlogDeleteTarget?.id === group.id && (
                  <div role="dialog" aria-modal="true" aria-labelledby={`delete-backlog-${group.id}`} style={{ background: "#111821", border: "1px solid #C0452C", borderRadius: 8, padding: 14, margin: "10px 0", boxShadow: "0 12px 28px rgba(0,0,0,0.35)" }}>
                    <div id={`delete-backlog-${group.id}`} style={{ fontWeight: 800, color: "#F0B09C", marginBottom: 8 }}>Delete this backlog?</div>
                    <div style={{ color: "#D6DBE3", fontSize: 13, lineHeight: 1.45, marginBottom: 12 }}>
                      This will delete <strong>{group.title}</strong> and all {group.items.length} backlog item{group.items.length === 1 ? "" : "s"} inside it. This cannot be undone.
                    </div>
                    <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, flexWrap: "wrap" }}>
                      <button className="sw-btn" onClick={() => setBacklogDeleteTarget(null)} style={{ background: "transparent", border: "1px solid #39455A", color: "#C5CDD9", padding: "7px 12px", fontSize: 12.5 }}>Cancel</button>
                      <button className="sw-btn" onClick={() => deleteBacklog(group)} style={{ background: "#C0452C", color: "#FFF", padding: "7px 12px", fontSize: 12.5 }}>Delete all items</button>
                    </div>
                  </div>
                )}
                {group.items.map((draft) => (
                  <div key={draft.id} className="sw-library-row" style={{ padding: "8px 0 8px 12px", borderLeft: group.generated ? "2px solid #39455A" : "2px solid transparent" }}>
                    <span style={{ background: TYPE_META[draft.type]?.color, color: "#fff", borderRadius: 4, padding: "3px 7px", fontSize: 11, fontWeight: 700 }}>{TYPE_META[draft.type]?.label}</span>
                    <button className="sw-btn" onClick={() => loadDraft(draft)} style={{ background: "transparent", color: "#E8EAEE", textAlign: "left", padding: 0, fontSize: 13.5 }}>
                      {draft.title}<span style={{ color: "#7E8A9B", marginLeft: 8 }}>{draft.score} · {draft.band}</span>
                    </button>
                    <span className="sw-library-actions" style={{ color: "#7E8A9B", fontSize: 12 }}>{draft.updatedAt ? new Date(draft.updatedAt).toLocaleDateString() : "No date"}</span>
                    <button className="sw-btn sw-library-actions" onClick={() => deleteDraft(draft.id)} style={{ background: "transparent", border: "1px solid #39455A", color: "#9AA5B5", padding: "5px 9px", fontSize: 12 }}>Delete</button>
                  </div>
                ))}
              </div>
            )) : <div style={{ color: "#7E8A9B", fontSize: 13 }}>No saved drafts yet.</div>}
          </div>
        )}

        {showSettings && (
          <div style={{ background: "#1A222D", border: "1px solid #39455A", borderRadius: 8, padding: 16, marginTop: 16 }}>
            <strong>AI critique settings</strong>
            <p style={{ color: "#9AA5B5", fontSize: 12.5, margin: "6px 0 14px" }}>AI is off by default. When enabled, only the current artifact text is sent to the endpoint you configure. Do not enter API keys on shared machines.</p>
            <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12, fontSize: 13 }}>
              <input type="checkbox" checked={settings.enabled} onChange={(e) => updateSetting("enabled", e.target.checked)} style={{ accentColor: meta.color }} />
              Enable AI critique
            </label>
            <div className="sw-settings-grid">
              <label style={{ fontSize: 12, color: "#9AA5B5" }}>API base URL<input className="sw-input" value={settings.baseUrl} onChange={(e) => updateSetting("baseUrl", e.target.value)} /></label>
              <label style={{ fontSize: 12, color: "#9AA5B5" }}>Model<input className="sw-input" value={settings.model} onChange={(e) => updateSetting("model", e.target.value)} /></label>
              <label style={{ fontSize: 12, color: "#9AA5B5" }}>API key<input className="sw-input" type="password" value={effectiveApiKey} onChange={(e) => updateApiKey(e.target.value)} placeholder="Stored only for this session unless remembered" /></label>
              <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12.5, color: "#C5CDD9", paddingTop: 20 }}>
                <input type="checkbox" checked={settings.rememberKey} onChange={(e) => toggleRememberKey(e.target.checked)} style={{ accentColor: meta.color }} />
                Remember key on this machine
              </label>
            </div>
          </div>
        )}

        {/* Type tabs styled as card stack */}
        <div style={{ display: "flex", gap: 6, marginTop: 20, flexWrap: "wrap" }}>
          {Object.entries(TYPE_META).map(([k, m]) => (
            <button key={k} onClick={() => { setType(k); setAi({ status: "idle", text: "" }); }} className="sw-btn"
              style={{
                padding: ws ? "12px 22px" : "9px 18px",
                fontSize: ws ? 16 : 13.5,
                background: type === k ? m.color : "#1A222D",
                color: type === k ? "#FFF" : "#9AA5B5",
                borderTop: `3px solid ${m.color}`,
                borderRadius: "6px 6px 0 0",
              }}>
              {m.label}
            </button>
          ))}
        </div>
      </header>

      <main className="sw-main">
        {/* ── LEFT: guided form ── */}
        <section className="sw-no-print" style={{ background: "#1A222D", border: "1px solid #39455A", borderTop: `3px solid ${meta.color}`, borderRadius: "0 8px 8px 8px", padding: ws ? 28 : 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <div>
              <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 11, letterSpacing: "0.1em", textTransform: "uppercase", color: meta.color }}>{meta.label} anatomy</div>
              <div style={{ fontSize: ws ? 15 : 12.5, color: "#9AA5B5", marginTop: 2 }}>{meta.tagline}</div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="sw-btn" onClick={openSaveDialog} disabled={!hasContent} style={{ background: meta.color, color: "#FFF", padding: "7px 12px", fontSize: 12.5 }}>Save</button>
              <button className="sw-btn" onClick={() => setShowExamples(!showExamples)} style={{ background: "#28344575", border: "1px solid #39455A", color: "#C5CDD9", padding: "7px 12px", fontSize: 12.5 }}>Examples</button>
              <button className="sw-btn" onClick={clearAll} style={{ background: "transparent", border: "1px solid #39455A", color: "#9AA5B5", padding: "7px 12px", fontSize: 12.5 }}>Clear</button>
            </div>
          </div>

          {showSaveDialog && (
            <div role="dialog" aria-modal="true" aria-labelledby="save-destination-title" style={{ background: "#222B38", border: `1px solid ${meta.color}`, borderRadius: 8, padding: 14, marginBottom: 16, boxShadow: "0 12px 28px rgba(0,0,0,0.25)" }}>
              <div id="save-destination-title" style={{ fontWeight: 800, marginBottom: 8 }}>Save to backlog</div>
              <div style={{ color: "#9AA5B5", fontSize: 12.5, lineHeight: 1.45, marginBottom: 12 }}>Choose where this {meta.label.toLowerCase()} should live in the library.</div>

              <label style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "8px 0", color: "#D6DBE3", fontSize: 13 }}>
                <input type="radio" name="saveDestination" checked={saveDestination === "outside"} onChange={() => setSaveDestination("outside")} style={{ accentColor: meta.color, marginTop: 2 }} />
                <span><strong>Outside a backlog</strong><br /><span style={{ color: "#9AA5B5", fontSize: 12 }}>Save as an individual draft.</span></span>
              </label>

              {backlogGroups.map((group) => (
                <label key={group.id} style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "8px 0", color: "#D6DBE3", fontSize: 13 }}>
                  <input type="radio" name="saveDestination" checked={saveDestination === group.id} onChange={() => setSaveDestination(group.id)} style={{ accentColor: meta.color, marginTop: 2 }} />
                  <span><strong>{group.title}</strong><br /><span style={{ color: "#9AA5B5", fontSize: 12 }}>{group.items.length} artifact{group.items.length === 1 ? "" : "s"}</span></span>
                </label>
              ))}

              <label style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "8px 0", color: "#D6DBE3", fontSize: 13 }}>
                <input type="radio" name="saveDestination" checked={saveDestination === "new"} onChange={() => setSaveDestination("new")} style={{ accentColor: meta.color, marginTop: 2 }} />
                <span style={{ flex: 1 }}>
                  <strong>Create a new backlog group</strong>
                  <input className="sw-input" value={newBacklogTitle} placeholder={`${title} backlog`} onChange={(e) => { setNewBacklogTitle(e.target.value); setSaveDestination("new"); }} style={{ marginTop: 8 }} />
                </span>
              </label>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12 }}>
                <button className="sw-btn" onClick={() => setShowSaveDialog(false)} style={{ background: "transparent", border: "1px solid #39455A", color: "#C5CDD9", padding: "7px 12px", fontSize: 12.5 }}>Cancel</button>
                <button className="sw-btn" onClick={saveDraft} style={{ background: meta.color, color: "#FFF", padding: "7px 12px", fontSize: 12.5 }}>Save</button>
              </div>
            </div>
          )}

          {showExamples && (
            <div style={{ background: "#222B38", border: "1px solid #39455A", borderRadius: 8, padding: 14, marginBottom: 16 }}>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>Teaching examples — load one, critique it with the room</div>
              {["good", "bad"].map((kind) => (
                <div key={kind} style={{ display: "flex", gap: 10, alignItems: "flex-start", marginBottom: kind === "good" ? 10 : 0 }}>
                  <button className="sw-btn" onClick={() => loadExample(kind)}
                    style={{ background: kind === "good" ? "#3E8E5A" : "#C0452C", color: "#FFF", padding: "6px 12px", fontSize: 12, whiteSpace: "nowrap" }}>
                    Load {kind === "good" ? "strong" : "weak"} example
                  </button>
                  <span style={{ fontSize: 12.5, color: "#9AA5B5", lineHeight: 1.45 }}>{EXAMPLES[type][kind].note}</span>
                </div>
              ))}
            </div>
          )}

          {ws && (
            <div style={{ background: meta.tint, color: "#33302A", borderRadius: 8, padding: "12px 14px", marginBottom: 16, fontSize: 14.5, lineHeight: 1.5 }}>
              <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 10.5, letterSpacing: "0.1em", textTransform: "uppercase", color: meta.color, marginBottom: 6 }}>Coach's notes</div>
              {TEACHING_TIPS[type].map((t, i) => (
                <div key={i} style={{ marginBottom: i < TEACHING_TIPS[type].length - 1 ? 6 : 0 }}>{t}</div>
              ))}
            </div>
          )}

          {defs.map((d) => (
            <div key={d.key} style={{ marginBottom: 14 }}>
              <label style={{ display: "block", fontSize: ws ? 15 : 12.5, fontWeight: 600, marginBottom: 4 }}>
                {d.label}
                <span style={{ fontWeight: 400, color: "#5A6578", marginLeft: 8, fontSize: ws ? 13 : 11.5 }}>{d.hint}</span>
              </label>
              {d.multiline ? (
                <textarea className="sw-input" rows={2} value={fields[d.key] || ""} placeholder={d.placeholder} onChange={(e) => setField(d.key, e.target.value)} style={{ resize: "vertical" }} />
              ) : (
                <input className="sw-input" value={fields[d.key] || ""} placeholder={d.placeholder} onChange={(e) => setField(d.key, e.target.value)} />
              )}
            </div>
          ))}

          {AC_LABEL[type] && (
            <div style={{ marginTop: 18 }}>
              <div style={{ fontSize: ws ? 15 : 12.5, fontWeight: 600, marginBottom: 8 }}>{AC_LABEL[type]}</div>
              {ac.map((a, i) => (
                <div key={i} style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                  <input className="sw-input" value={a} placeholder={type === "story" ? "Given …, when …, then …" : "Observable, testable behavior"} onChange={(e) => setACItem(i, e.target.value)} />
                  <button className="sw-btn" onClick={() => removeAC(i)} aria-label="Remove criterion" style={{ background: "transparent", border: "1px solid #39455A", color: "#9AA5B5", width: 34, flexShrink: 0 }}>×</button>
                </div>
              ))}
              <button className="sw-btn" onClick={addAC} style={{ background: "transparent", border: `1px dashed ${meta.color}`, color: meta.color, padding: "7px 14px", fontSize: 12.5 }}>+ Add criterion</button>
            </div>
          )}
        </section>

        {/* ── RIGHT: live card + linter + AI ── */}
        <section>
          {/* The card — signature element */}
            <div className="sw-print-card" style={{ transform: "rotate(-0.6deg)", marginBottom: 20 }}>
            <div style={{
              background: "#FBF8F1",
              color: "#2B2A26",
              borderRadius: 4,
              borderTop: `10px solid ${meta.color}`,
              boxShadow: "0 8px 24px rgba(0,0,0,0.35), 0 2px 4px rgba(0,0,0,0.25)",
              padding: ws ? "26px 28px" : "20px 22px",
              position: "relative",
              minHeight: 140,
            }}>
              <div style={{ position: "absolute", top: -14, left: "50%", transform: "translateX(-50%) rotate(1.5deg)", width: 76, height: 22, background: "rgba(214,206,186,0.85)", borderRadius: 2, boxShadow: "0 1px 2px rgba(0,0,0,0.15)" }} aria-hidden="true" />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <span className="sw-mono" style={{ fontSize: 10.5, letterSpacing: "0.12em", textTransform: "uppercase", color: meta.color, fontWeight: 500 }}>{meta.label} card</span>
                <div className="sw-no-print" style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
                  <button className="sw-btn" onClick={copyCard} style={{ background: "transparent", border: "1px solid #C9C2B2", color: "#6B675C", padding: "4px 10px", fontSize: 11 }}>{copied ? "Copied" : "Copy text"}</button>
                  <button className="sw-btn" onClick={copyMarkdown} style={{ background: "transparent", border: "1px solid #C9C2B2", color: "#6B675C", padding: "4px 10px", fontSize: 11 }}>{mdCopied ? "Copied MD" : "Copy MD"}</button>
                  <button className="sw-btn" onClick={() => downloadText(`${safeFileName(title)}.md`, markdown)} style={{ background: "transparent", border: "1px solid #C9C2B2", color: "#6B675C", padding: "4px 10px", fontSize: 11 }}>Download MD</button>
                </div>
              </div>
              <div style={{ fontSize: ws ? 21 : 16.5, lineHeight: 1.5, whiteSpace: "pre-wrap", fontWeight: hasContent ? 400 : 400, color: hasContent ? "#2B2A26" : "#A39C8A" }}>
                {hasContent ? (ws && showQualityCheck ? renderHighlightedCard(type, fields, ac) : cardText) : "The card writes itself as you fill in the anatomy. Blanks show as ____ so the room can see what's missing."}
              </div>
              {hasContent && ws && showQualityCheck && <HighlightLegend />}
            </div>
          </div>

          {/* Linter */}
          <div className="sw-print-panel" style={{ background: "#1A222D", border: "1px solid #39455A", borderRadius: 8, padding: ws ? 22 : 18, marginBottom: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: showQualityCheck ? 12 : 0, flexWrap: "wrap" }}>
              <span className="sw-mono" style={{ fontSize: 11, letterSpacing: "0.1em", textTransform: "uppercase", color: "#9AA5B5" }}>Quality check</span>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                {showQualityCheck && (
                  <span className="sw-mono" style={{ fontSize: ws ? 17 : 14, color: bandColor, fontWeight: 500 }}>
                    {hasContent ? `${lint.score} · ${lint.band}` : "—"}
                  </span>
                )}
                {ws && (
                  <button
                    className="sw-btn sw-no-print"
                    onClick={() => setShowQualityCheck((value) => !value)}
                    style={{ background: showQualityCheck ? "#283445" : meta.color, color: showQualityCheck ? "#C5CDD9" : "#FFF", border: "1px solid #39455A", padding: "7px 12px", fontSize: 12.5 }}
                  >
                    {showQualityCheck ? "Hide coaching" : "Reveal coaching"}
                  </button>
                )}
              </div>
            </div>
            {showQualityCheck ? (
              hasContent ? lint.findings.map((f, i) => (
                <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", marginBottom: 8, fontSize: ws ? 15.5 : 13, lineHeight: 1.45 }}>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: sevStyle[f.severity].dot, marginTop: ws ? 7 : 5, flexShrink: 0 }} aria-hidden="true" />
                  <span style={{ color: f.severity === "pass" ? "#7E8A9B" : "#D6DBE3" }}>{f.text}</span>
                </div>
              )) : <div style={{ fontSize: 13, color: "#5A6578" }}>Start typing and the linter scores as you go — INVEST checks, vague-word flags, missing-anatomy warnings.</div>
            ) : (
              <div className="sw-no-print" style={{ fontSize: ws ? 14.5 : 13, color: "#7E8A9B", lineHeight: 1.45 }}>
                Coaching help is hidden. Ask what the room notices, then reveal the highlights and full check together.
              </div>
            )}
          </div>

          {/* AI assist */}
          <div className="sw-no-print" style={{ background: "#1A222D", border: "1px dashed #39455A", borderRadius: 8, padding: ws ? 22 : 18 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <div>
                <span className="sw-mono" style={{ fontSize: 11, letterSpacing: "0.1em", textTransform: "uppercase", color: "#9AA5B5" }}>AI critique · optional</span>
                <div style={{ fontSize: 12, color: "#5A6578", marginTop: 2 }}>Off by default. Sends this artifact text only to your configured endpoint.</div>
              </div>
              <button className="sw-btn" onClick={runAI} disabled={!hasContent || ai.status === "loading" || !settings.enabled}
                style={{ background: hasContent && settings.enabled ? meta.color : "#2A3442", color: hasContent && settings.enabled ? "#FFF" : "#5A6578", padding: "9px 16px", fontSize: 13 }}>
                {ai.status === "loading" ? "Thinking…" : "Coach me"}
              </button>
            </div>
            {ai.status === "done" && (
              <div style={{ marginTop: 14, fontSize: ws ? 15.5 : 13.5, lineHeight: 1.55, color: "#D6DBE3", borderLeft: `3px solid ${meta.color}`, paddingLeft: 14 }}>{ai.text}</div>
            )}
            {ai.status === "error" && (
              <div style={{ marginTop: 14, fontSize: 13, color: "#D9A21B" }}>{ai.text}</div>
            )}
          </div>
        </section>
      </main>

      <footer className="sw-no-print sw-mono" style={{ textAlign: "center", padding: "0 24px 28px", fontSize: 11.5, color: "#5A6578" }}>
        Backlog Coach · templates + linter offline · AI assist optional
      </footer>
    </div>
  );
}
