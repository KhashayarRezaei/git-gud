import { spawnSync } from "node:child_process";

/** Run a git command, returning trimmed stdout. Throws on non-zero exit. */
function git(args: string[]): string {
  const res = spawnSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (res.error) throw res.error;
  if (res.status !== 0) {
    const stderr = (res.stderr || "").trim();
    throw new Error(stderr || `git ${args.join(" ")} exited with code ${res.status}`);
  }
  return (res.stdout || "").trim();
}

export function isGitRepo(): boolean {
  const res = spawnSync("git", ["rev-parse", "--is-inside-work-tree"], { encoding: "utf8" });
  return res.status === 0 && (res.stdout || "").trim() === "true";
}

/**
 * The diff to review.
 * - staged (default): `git diff --cached` — what a plain `git commit` would record.
 * - all: `git diff HEAD` — staged + unstaged tracked changes.
 */
export function getDiff(scope: "staged" | "all"): string {
  const args =
    scope === "all"
      ? ["diff", "HEAD", "--no-color"]
      : ["diff", "--cached", "--no-color"];
  return git(args);
}

/** File paths included in the chosen scope, for a quick at-a-glance header. */
export function getChangedFiles(scope: "staged" | "all"): string[] {
  const args =
    scope === "all"
      ? ["diff", "HEAD", "--name-only"]
      : ["diff", "--cached", "--name-only"];
  const out = git(args);
  return out ? out.split("\n").filter(Boolean) : [];
}

/** Stage everything (used by `commit --all` so the suggested message matches what's committed). */
export function stageAll(): void {
  git(["add", "-A"]);
}

/** Create a commit with the given message. Returns the short summary git prints. */
export function commit(message: string): string {
  return git(["commit", "-m", message]);
}

export function currentBranch(): string {
  try {
    return git(["rev-parse", "--abbrev-ref", "HEAD"]);
  } catch {
    return "";
  }
}
