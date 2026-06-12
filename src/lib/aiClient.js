const DEFAULT_BASE_URL = ["https:", "", "api.anthropic.com"].join("/");
const DEFAULT_MODEL = "claude-sonnet-4-20250514";

export const DEFAULT_AI_SETTINGS = {
  enabled: false,
  baseUrl: DEFAULT_BASE_URL,
  model: DEFAULT_MODEL,
  rememberKey: false,
};

export async function critiqueArtifact({ settings, apiKey, typeLabel, cardText }) {
  if (!settings?.enabled) {
    throw new Error("AI critique is disabled in settings.");
  }
  if (!apiKey?.trim()) {
    throw new Error("Add an API key in Settings before running AI critique.");
  }

  const baseUrl = (settings.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, "");
  const response = await fetch(`${baseUrl}/v1/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "anthropic-dangerous-direct-browser-access": "true",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: settings.model || DEFAULT_MODEL,
      max_tokens: 1000,
      messages: [{
        role: "user",
        content: `You are an experienced SAFe agile coach reviewing a draft ${typeLabel.toLowerCase()} during a backlog workshop. Be direct and specific: name what works, name what does not, and give one concrete rewrite suggestion for the weakest part. Keep it under 150 words, plain prose, no headers or bullets.\n\nDraft ${typeLabel}:\n${cardText}`,
      }],
    }),
  });

  if (!response.ok) {
    throw new Error(`AI critique failed with HTTP ${response.status}.`);
  }

  const data = await response.json();
  return (data.content || [])
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\n")
    .trim();
}

export async function generateBacklogWithAI({ settings, apiKey, intake }) {
  if (!settings?.enabled) {
    throw new Error("Enable AI in Settings before using AI backlog generation.");
  }
  if (!apiKey?.trim()) {
    throw new Error("Add an API key in Settings before using AI backlog generation.");
  }

  const baseUrl = (settings.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, "");
  const response = await fetch(`${baseUrl}/v1/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "anthropic-dangerous-direct-browser-access": "true",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: settings.model || DEFAULT_MODEL,
      max_tokens: 3500,
      messages: [{
        role: "user",
        content: `You are an experienced SAFe agile coach helping create a starter backlog for a workshop. Return ONLY valid JSON matching this schema, with no markdown fences and no commentary:
{
  "backlogTitle": "short title",
  "artifacts": [
    { "type": "epic", "fields": { "forWhom": "", "who": "", "the": "", "isA": "", "that": "", "unlike": "", "ourSolution": "", "leadingIndicators": "", "mvp": "" }, "ac": [] },
    { "type": "capability", "fields": { "name": "", "description": "", "benefitHypothesis": "" }, "ac": [] },
    { "type": "feature", "fields": { "name": "", "benefitHypothesis": "" }, "ac": [] },
    { "type": "story", "fields": { "persona": "", "want": "", "soThat": "" }, "ac": [] }
  ]
}

Rules:
- Create exactly 1 epic.
- Create 3 to 5 features.
- Create 3 to 6 stories.
- Create capabilities only if ART scope is "multiple"; otherwise omit capabilities.
- Keep all text specific, measurable where appropriate, and suitable for a SAFe backlog workshop.
- Acceptance criteria should be observable behavior; stories should prefer Given/When/Then.
- This is starter coaching material, not final committed scope.

Intake:
${JSON.stringify(intake, null, 2)}`,
      }],
    }),
  });

  if (!response.ok) {
    throw new Error(`AI backlog generation failed with HTTP ${response.status}.`);
  }

  const data = await response.json();
  return (data.content || [])
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\n")
    .trim();
}

export async function generateMvpBreakdownWithAI({ settings, apiKey, backlogMarkdown }) {
  if (!settings?.enabled) {
    throw new Error("Enable AI in Settings before using AI MVP breakdown.");
  }
  if (!apiKey?.trim()) {
    throw new Error("Add an API key in Settings before using AI MVP breakdown.");
  }

  const baseUrl = (settings.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, "");
  const response = await fetch(`${baseUrl}/v1/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "anthropic-dangerous-direct-browser-access": "true",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: settings.model || DEFAULT_MODEL,
      max_tokens: 1800,
      messages: [{
        role: "user",
        content: `Break this backlog into small MVP slices for a coding AI to implement. Return markdown only. Use headings "MVP 1", "MVP 2", etc. For each MVP include: Goal, Included backlog items/features/stories, Explicit exclusions, and Validation/demo criteria. Keep the slices small and ordered by learning value.\n\nBacklog:\n${backlogMarkdown}`,
      }],
    }),
  });

  if (!response.ok) {
    throw new Error(`AI MVP breakdown failed with HTTP ${response.status}.`);
  }

  const data = await response.json();
  return (data.content || [])
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\n")
    .trim();
}
