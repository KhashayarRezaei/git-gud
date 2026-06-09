import { test } from "node:test";
import assert from "node:assert/strict";
import { parseArgs, DEFAULT_MODEL } from "../src/args.js";
import { truncateDiff } from "../src/review.js";
import { fullCommitMessage } from "../src/render.js";

test("defaults to review of staged changes with the default model", () => {
  const a = parseArgs([]);
  assert.equal(a.command, "review");
  assert.equal(a.scope, "staged");
  assert.equal(a.model, DEFAULT_MODEL);
  assert.equal(a.deep, false);
  assert.equal(a.json, false);
});

test("parses the commit command and --all", () => {
  const a = parseArgs(["commit", "--all"]);
  assert.equal(a.command, "commit");
  assert.equal(a.scope, "all");
});

test("short flags: -a, -y, -m", () => {
  const a = parseArgs(["commit", "-a", "-y", "-m"]);
  assert.equal(a.scope, "all");
  assert.equal(a.yes, true);
  assert.equal(a.messageOnly, true);
});

test("--model takes the next token, and --model= inline both work", () => {
  assert.equal(parseArgs(["--model", "claude-haiku-4-5"]).model, "claude-haiku-4-5");
  assert.equal(parseArgs(["--model=claude-sonnet-4-6"]).model, "claude-sonnet-4-6");
});

test("--help and --version short-circuit", () => {
  assert.equal(parseArgs(["commit", "--help"]).command, "help");
  assert.equal(parseArgs(["-v"]).command, "version");
});

test("unknown flags are collected, not silently dropped", () => {
  const a = parseArgs(["--bogus", "review"]);
  assert.deepEqual(a.unknown, ["--bogus"]);
});

test("first command wins; later command tokens become noise-free", () => {
  const a = parseArgs(["review", "commit"]);
  assert.equal(a.command, "review");
});

test("truncateDiff leaves small diffs alone and marks large ones", () => {
  assert.deepEqual(truncateDiff("hello", 100), { diff: "hello", truncated: false });
  const big = "x".repeat(50);
  const res = truncateDiff(big, 10);
  assert.equal(res.truncated, true);
  assert.ok(res.diff.includes("truncated"));
});

test("fullCommitMessage joins subject and body, omits empty body", () => {
  assert.equal(
    fullCommitMessage({ commit: { subject: "feat: x", body: "" }, summary: "", issues: [] }),
    "feat: x",
  );
  assert.equal(
    fullCommitMessage({ commit: { subject: "feat: x", body: "- did y" }, summary: "", issues: [] }),
    "feat: x\n\n- did y",
  );
});
