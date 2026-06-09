import pc from "picocolors";
import type { Issue, ReviewResult, Severity } from "./review.js";

/** Full commit message (subject + blank line + body) ready for `git commit -m`. */
export function fullCommitMessage(r: ReviewResult): string {
  const subject = r.commit.subject.trim();
  const body = r.commit.body.trim();
  return body ? `${subject}\n\n${body}` : subject;
}

const SEVERITY_META: Record<Severity, { label: string; color: (s: string) => string; icon: string }> = {
  critical: { label: "critical", color: pc.red, icon: "✗" },
  warning: { label: "warning", color: pc.yellow, icon: "!" },
  nit: { label: "nit", color: pc.blue, icon: "·" },
};

function renderIssues(issues: Issue[]): string {
  if (issues.length === 0) {
    return pc.green("✓ No issues found — looks clean.");
  }
  const order: Severity[] = ["critical", "warning", "nit"];
  const sorted = [...issues].sort((a, b) => order.indexOf(a.severity) - order.indexOf(b.severity));
  const lines = sorted.map((i) => {
    const m = SEVERITY_META[i.severity] ?? SEVERITY_META.nit;
    const tag = m.color(`${m.icon} ${m.label}`);
    return `  ${tag} ${pc.dim(i.file)}\n    ${i.description}`;
  });
  return lines.join("\n");
}

export function renderHuman(r: ReviewResult, opts: { messageOnly: boolean }): string {
  const parts: string[] = [];

  parts.push(pc.bold(pc.cyan("\n● Suggested commit message")));
  parts.push("  " + pc.bold(r.commit.subject));
  if (r.commit.body.trim()) {
    for (const line of r.commit.body.trim().split("\n")) {
      parts.push("  " + pc.dim(line));
    }
  }

  if (!opts.messageOnly) {
    parts.push(pc.bold(pc.cyan("\n● Review")));
    parts.push(renderIssues(r.issues));
  }

  return parts.join("\n") + "\n";
}

export function issueCounts(issues: Issue[]): Record<Severity, number> {
  return issues.reduce(
    (acc, i) => {
      acc[i.severity] = (acc[i.severity] ?? 0) + 1;
      return acc;
    },
    { critical: 0, warning: 0, nit: 0 } as Record<Severity, number>,
  );
}

const FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];

/** Minimal spinner; no-ops when stderr isn't a TTY (CI, pipes). */
export function spinner(text: string) {
  const isTTY = process.stderr.isTTY;
  let i = 0;
  let timer: ReturnType<typeof setInterval> | undefined;
  if (isTTY) {
    timer = setInterval(() => {
      process.stderr.write(`\r${pc.cyan(FRAMES[i % FRAMES.length])} ${text}`);
      i++;
    }, 80);
  }
  return {
    stop() {
      if (timer) clearInterval(timer);
      if (isTTY) process.stderr.write("\r\x1b[2K"); // clear line
    },
  };
}

export const c = pc;
