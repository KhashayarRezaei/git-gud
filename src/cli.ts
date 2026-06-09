import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { parseArgs, HELP } from "./args.js";
import { isGitRepo, getDiff, getChangedFiles, stageAll, commit } from "./git.js";
import { review } from "./review.js";
import { renderHuman, fullCommitMessage, issueCounts, spinner, c } from "./render.js";

const VERSION = "0.1.0";

function fail(msg: string): never {
  process.stderr.write(`${c.red("error:")} ${msg}\n`);
  process.exit(1);
}

async function confirm(question: string): Promise<boolean> {
  if (!stdin.isTTY) return false;
  const rl = createInterface({ input: stdin, output: stdout });
  try {
    const answer = (await rl.question(`${question} ${c.dim("[y/N]")} `)).trim().toLowerCase();
    return answer === "y" || answer === "yes";
  } finally {
    rl.close();
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.command === "help") {
    stdout.write(HELP);
    return;
  }
  if (args.command === "version") {
    stdout.write(`${VERSION}\n`);
    return;
  }
  if (args.unknown.length > 0) {
    fail(`unknown argument: ${args.unknown[0]}\nRun \`git gud --help\` for usage.`);
  }

  if (!isGitRepo()) {
    fail("not a git repository. Run this inside a git repo.");
  }

  // For `commit --all`, stage first so the suggested message matches the commit.
  if (args.command === "commit" && args.scope === "all") {
    stageAll();
    args.scope = "staged";
  }

  const diff = getDiff(args.scope);
  if (!diff.trim()) {
    const hint =
      args.scope === "staged"
        ? "No staged changes. Stage something with `git add`, or use `--all` to include unstaged changes."
        : "No changes to review.";
    fail(hint);
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    fail(
      "ANTHROPIC_API_KEY is not set.\n" +
        "  Get a key at https://console.anthropic.com and export it:\n" +
        "    export ANTHROPIC_API_KEY=sk-ant-...",
    );
  }

  const files = getChangedFiles(args.scope);
  if (!args.json) {
    process.stderr.write(
      c.dim(`Reviewing ${files.length} file${files.length === 1 ? "" : "s"} (${args.scope})…\n`),
    );
  }

  const spin = args.json ? { stop() {} } : spinner(args.deep ? "Thinking deeply…" : "Reviewing diff…");
  let result;
  try {
    result = await review({
      diff,
      model: args.model,
      deep: args.deep,
      messageOnly: args.messageOnly,
      apiKey,
    });
  } catch (err) {
    spin.stop();
    fail(err instanceof Error ? err.message : String(err));
  } finally {
    spin.stop();
  }

  if (args.json) {
    stdout.write(JSON.stringify(result, null, 2) + "\n");
  } else {
    stdout.write(renderHuman(result, { messageOnly: args.messageOnly }));
  }

  const message = fullCommitMessage(result);

  if (args.command === "review") {
    if (!args.json) {
      const counts = issueCounts(result.issues);
      if (counts.critical > 0) {
        process.stderr.write(
          c.red(`\n${counts.critical} critical issue${counts.critical === 1 ? "" : "s"} — worth a look before committing.\n`),
        );
        process.exitCode = 2; // non-zero so pre-commit hooks / CI can gate on it
      }
      process.stderr.write(c.dim(`\nTo commit with this message: git gud commit\n`));
    }
    return;
  }

  // command === "commit"
  const proceed = args.yes || (await confirm("\nCommit with this message?"));
  if (!proceed) {
    process.stderr.write(c.dim("Aborted. Nothing was committed.\n"));
    process.exitCode = 1;
    return;
  }
  try {
    const out = commit(message);
    process.stdout.write(c.green("\n✓ Committed.\n") + c.dim(out + "\n"));
  } catch (err) {
    fail(err instanceof Error ? err.message : String(err));
  }
}

main().catch((err) => {
  fail(err instanceof Error ? err.message : String(err));
});
