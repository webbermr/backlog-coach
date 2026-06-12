import { useState, useEffect } from "react";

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

// ─────────────────────────────────────────────────────────────────────────────
export default function Storywright() {
  const [type, setType] = useState("story");
  const [allFields, setAllFields] = useState({ epic: {}, capability: {}, feature: {}, story: {} });
  const [allAC, setAllAC] = useState({ epic: [], capability: [""], feature: ["", ""], story: ["", ""] });
  const [workshop, setWorkshop] = useState(false);
  const [showExamples, setShowExamples] = useState(false);
  const [ai, setAi] = useState({ status: "idle", text: "" });
  const [copied, setCopied] = useState(false);

  const fields = allFields[type];
  const ac = allAC[type];
  const meta = TYPE_META[type];
  const defs = FIELD_DEFS[type];
  const lint = lintArtifact(type, fields, ac);
  const cardText = assembleText(type, fields, ac);
  const hasContent = Object.values(fields).some((v) => (v || "").trim());

  const setField = (k, v) => setAllFields((p) => ({ ...p, [type]: { ...p[type], [k]: v } }));
  const setACItem = (i, v) => setAllAC((p) => ({ ...p, [type]: p[type].map((a, j) => (j === i ? v : a)) }));
  const addAC = () => setAllAC((p) => ({ ...p, [type]: [...p[type], ""] }));
  const removeAC = (i) => setAllAC((p) => ({ ...p, [type]: p[type].filter((_, j) => j !== i) }));

  const loadExample = (kind) => {
    const ex = EXAMPLES[type][kind];
    setAllFields((p) => ({ ...p, [type]: { ...ex.fields } }));
    setAllAC((p) => ({ ...p, [type]: ex.ac ? [...ex.ac] : type === "epic" ? [] : [""] }));
    setShowExamples(false);
    setAi({ status: "idle", text: "" });
  };

  const clearAll = () => {
    setAllFields((p) => ({ ...p, [type]: {} }));
    setAllAC((p) => ({ ...p, [type]: type === "epic" ? [] : ["", ""] }));
    setAi({ status: "idle", text: "" });
  };

  const copyCard = async () => {
    try {
      await navigator.clipboard.writeText(cardText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (e) { /* clipboard unavailable */ }
  };

  const runAI = async () => {
    setAi({ status: "loading", text: "" });
    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          messages: [{
            role: "user",
            content: `You are an experienced SAFe agile coach reviewing a draft ${meta.label.toLowerCase()} during a backlog workshop. Be direct and specific, like a good coach: name what works, name what doesn't, and give one concrete rewrite suggestion for the weakest part. Keep it under 150 words, plain prose, no headers or bullets.\n\nDraft ${meta.label}:\n${cardText}`,
          }],
        }),
      });
      const data = await response.json();
      const text = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
      setAi({ status: text ? "done" : "error", text: text || "No response received." });
    } catch (e) {
      setAi({ status: "error", text: "AI critique unavailable right now. The template and linter work fully offline — that's by design." });
    }
  };

  const sevStyle = { fail: { dot: "#C0452C", label: "Fix" }, warn: { dot: "#D9A21B", label: "Look" }, pass: { dot: "#3E8E5A", label: "OK" } };
  const bandColor = lint.score >= 80 ? "#3E8E5A" : lint.score >= 50 ? "#D9A21B" : "#C0452C";
  const ws = workshop;

  return (
    <div style={{ minHeight: "100vh", background: "#222B38", fontFamily: "'Public Sans', system-ui, sans-serif", color: "#E8EAEE" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,600;12..96,800&family=Public+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap');
        .sw-input { width:100%; background:#1A222D; border:1px solid #39455A; border-radius:6px; color:#E8EAEE; padding:10px 12px; font-size:${ws ? "17px" : "14px"}; font-family:'Public Sans',sans-serif; outline:none; transition:border-color .15s; }
        .sw-input:focus { border-color:${meta.color}; }
        .sw-input::placeholder { color:#5A6578; }
        .sw-main { max-width:1200px; margin:0 auto; padding:0 24px 48px; display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:24px; }
        @media (max-width: 860px) { .sw-main { grid-template-columns:1fr; } }
        .sw-btn { cursor:pointer; border:none; border-radius:6px; font-family:'Public Sans',sans-serif; font-weight:600; transition:opacity .15s; }
        .sw-btn:hover { opacity:.85; }
        .sw-btn:focus-visible { outline:2px solid #E8EAEE; outline-offset:2px; }
        @media (prefers-reduced-motion: reduce) { * { transition:none !important; animation:none !important; } }
      `}</style>

      {/* Header */}
      <header style={{ padding: "20px 24px 0", maxWidth: 1200, margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
          <div>
            <h1 style={{ fontFamily: "'Bricolage Grotesque', sans-serif", fontWeight: 800, fontSize: ws ? 38 : 30, margin: 0, letterSpacing: "-0.02em" }}>
              Storywright
            </h1>
            <p style={{ margin: "4px 0 0", color: "#9AA5B5", fontSize: ws ? 16 : 13 }}>
              Backlog artifacts, well-formed by construction. Templates and linting run fully offline.
            </p>
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "#9AA5B5", cursor: "pointer", userSelect: "none" }}>
            <input type="checkbox" checked={workshop} onChange={(e) => setWorkshop(e.target.checked)} style={{ accentColor: meta.color, width: 16, height: 16 }} />
            Workshop mode <span style={{ color: "#5A6578" }}>(big type + teaching tips)</span>
          </label>
        </div>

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
        <section style={{ background: "#1A222D", border: "1px solid #39455A", borderTop: `3px solid ${meta.color}`, borderRadius: "0 8px 8px 8px", padding: ws ? 28 : 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <div>
              <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 11, letterSpacing: "0.1em", textTransform: "uppercase", color: meta.color }}>{meta.label} anatomy</div>
              <div style={{ fontSize: ws ? 15 : 12.5, color: "#9AA5B5", marginTop: 2 }}>{meta.tagline}</div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="sw-btn" onClick={() => setShowExamples(!showExamples)} style={{ background: "#28344575", border: "1px solid #39455A", color: "#C5CDD9", padding: "7px 12px", fontSize: 12.5 }}>Examples</button>
              <button className="sw-btn" onClick={clearAll} style={{ background: "transparent", border: "1px solid #39455A", color: "#9AA5B5", padding: "7px 12px", fontSize: 12.5 }}>Clear</button>
            </div>
          </div>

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
          <div style={{ transform: "rotate(-0.6deg)", marginBottom: 20 }}>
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
                <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 10.5, letterSpacing: "0.12em", textTransform: "uppercase", color: meta.color, fontWeight: 500 }}>{meta.label} card</span>
                <button className="sw-btn" onClick={copyCard} style={{ background: "transparent", border: "1px solid #C9C2B2", color: "#6B675C", padding: "4px 10px", fontSize: 11 }}>
                  {copied ? "Copied" : "Copy text"}
                </button>
              </div>
              <div style={{ fontFamily: "'Bricolage Grotesque', sans-serif", fontSize: ws ? 21 : 16.5, lineHeight: 1.5, whiteSpace: "pre-wrap", fontWeight: hasContent ? 400 : 400, color: hasContent ? "#2B2A26" : "#A39C8A" }}>
                {hasContent ? cardText : "The card writes itself as you fill in the anatomy. Blanks show as ____ so the room can see what's missing."}
              </div>
            </div>
          </div>

          {/* Linter */}
          <div style={{ background: "#1A222D", border: "1px solid #39455A", borderRadius: 8, padding: ws ? 22 : 18, marginBottom: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 11, letterSpacing: "0.1em", textTransform: "uppercase", color: "#9AA5B5" }}>Quality check · offline</span>
              <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: ws ? 17 : 14, color: bandColor, fontWeight: 500 }}>
                {hasContent ? `${lint.score} · ${lint.band}` : "—"}
              </span>
            </div>
            {hasContent ? lint.findings.map((f, i) => (
              <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", marginBottom: 8, fontSize: ws ? 15.5 : 13, lineHeight: 1.45 }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: sevStyle[f.severity].dot, marginTop: ws ? 7 : 5, flexShrink: 0 }} aria-hidden="true" />
                <span style={{ color: f.severity === "pass" ? "#7E8A9B" : "#D6DBE3" }}>{f.text}</span>
              </div>
            )) : <div style={{ fontSize: 13, color: "#5A6578" }}>Start typing and the linter scores as you go — INVEST checks, vague-word flags, missing-anatomy warnings.</div>}
          </div>

          {/* AI assist */}
          <div style={{ background: "#1A222D", border: "1px dashed #39455A", borderRadius: 8, padding: ws ? 22 : 18 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <div>
                <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 11, letterSpacing: "0.1em", textTransform: "uppercase", color: "#9AA5B5" }}>AI critique · optional</span>
                <div style={{ fontSize: 12, color: "#5A6578", marginTop: 2 }}>Sends card text to Claude. Skip in restricted environments.</div>
              </div>
              <button className="sw-btn" onClick={runAI} disabled={!hasContent || ai.status === "loading"}
                style={{ background: hasContent ? meta.color : "#2A3442", color: hasContent ? "#FFF" : "#5A6578", padding: "9px 16px", fontSize: 13, cursor: hasContent ? "pointer" : "default" }}>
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

      <footer style={{ textAlign: "center", padding: "0 24px 28px", fontSize: 11.5, color: "#5A6578", fontFamily: "'IBM Plex Mono', monospace" }}>
        Storywright prototype · templates + linter offline · AI assist optional
      </footer>
    </div>
  );
}
