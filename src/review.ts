import Anthropic from "@anthropic-ai/sdk";

export type Severity = "critical" | "warning" | "nit";

export interface Issue {
  severity: Severity;
  file: string;
  description: string;
}

export interface ReviewResult {
  commit: { subject: string; body: string };
  summary: string;
  issues: Issue[];
}

export interface ReviewOptions {
  diff: string;
  model: string;
  /** Enable adaptive thinking + higher effort for a deeper (slower) review. */
  deep: boolean;
  /** Skip issue-finding; only produce a commit message. */
  messageOnly: boolean;
  apiKey: string;
}

// Keep the diff under a sane size so a giant changeset doesn't blow the budget.
// ~12k lines is plenty for a commit-sized review; bigger than that and the diff
// is the problem, not the commit message.
const MAX_DIFF_CHARS = 200_000;

export function truncateDiff(diff: string, max = MAX_DIFF_CHARS): { diff: string; truncated: boolean } {
  if (diff.length <= max) return { diff, truncated: false };
  return { diff: diff.slice(0, max) + "\n\n[... diff truncated for review ...]", truncated: true };
}

const SYSTEM_PROMPT = `You are a sharp, pragmatic senior engineer reviewing a git diff right before it is committed.

You do two things:
1. Write a high-quality commit message for the change.
2. Flag genuine problems a reviewer would catch.

Commit message rules:
- Subject line: Conventional Commits format ("type(scope): summary"), imperative mood, no trailing period, <= 72 chars. Types: feat, fix, refactor, perf, docs, test, build, chore, style, ci.
- Body: explain WHAT changed and WHY at a high level. Use "- " bullet points. Omit the body (empty string) only for genuinely trivial changes.
- Describe only what the diff actually shows. Never invent changes.

Issue rules — report only real, actionable problems introduced by THIS diff:
- "critical": bugs, security holes, leaked secrets, data loss, broken logic, removed error handling.
- "warning": likely mistakes, missing edge cases, debug/console leftovers, unhandled errors, dead code.
- "nit": minor style/clarity suggestions.
Do NOT pad the list. If the change is clean, return an empty issues array. Be specific and concise — reference the file and what's wrong, not vague advice.`;

const SCHEMA = {
  type: "object",
  properties: {
    commit: {
      type: "object",
      properties: {
        subject: { type: "string" },
        body: { type: "string" },
      },
      required: ["subject", "body"],
      additionalProperties: false,
    },
    summary: { type: "string" },
    issues: {
      type: "array",
      items: {
        type: "object",
        properties: {
          severity: { type: "string", enum: ["critical", "warning", "nit"] },
          file: { type: "string" },
          description: { type: "string" },
        },
        required: ["severity", "file", "description"],
        additionalProperties: false,
      },
    },
  },
  required: ["commit", "summary", "issues"],
  additionalProperties: false,
} as const;

export async function review(opts: ReviewOptions): Promise<ReviewResult> {
  const client = new Anthropic({ apiKey: opts.apiKey });
  const { diff } = truncateDiff(opts.diff);

  const task = opts.messageOnly
    ? "Write a commit message for this diff. Return an empty issues array — issue-finding is disabled."
    : "Write a commit message for this diff and flag any real problems.";

  const response = await client.messages.create({
    model: opts.model,
    max_tokens: 4096,
    system: SYSTEM_PROMPT,
    ...(opts.deep ? { thinking: { type: "adaptive" } } : {}),
    output_config: {
      effort: opts.deep ? "high" : "medium",
      format: { type: "json_schema", schema: SCHEMA },
    },
    messages: [
      {
        role: "user",
        content: `${task}\n\nThe summary field should be one short sentence describing the change.\n\n--- BEGIN DIFF ---\n${diff}\n--- END DIFF ---`,
      },
    ],
  });

  const text = response.content.find((b) => b.type === "text");
  if (!text || text.type !== "text") {
    throw new Error("Model returned no text output.");
  }

  let parsed: ReviewResult;
  try {
    parsed = JSON.parse(text.text) as ReviewResult;
  } catch {
    throw new Error("Could not parse the model's response as JSON.");
  }
  // Defensive: structured output guarantees shape, but never trust blindly.
  parsed.issues = Array.isArray(parsed.issues) ? parsed.issues : [];
  return parsed;
}
