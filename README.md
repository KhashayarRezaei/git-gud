# git-gud

**AI code review for your git diff — flags issues and writes your commit message.**
Runs as `git gud`. Powered by [Claude](https://www.anthropic.com/claude).

[![npm](https://img.shields.io/npm/v/git-gud-cli.svg)](https://www.npmjs.com/package/git-gud-cli)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)](#requirements)

You staged your changes. Before you type out a commit message and hope you didn't
leave a `console.log` in there — run `git gud`. It reads your staged diff, writes a
clean [Conventional Commits](https://www.conventionalcommits.org/) message, and
flags the real problems a reviewer would catch.

```console
$ git add -p
$ git gud
Reviewing 2 files (staged)…

● Suggested commit message
  feat(auth): add refresh-token rotation on login
  - rotate and persist a new refresh token on each successful login
  - revoke the previous token to limit replay windows

● Review
  ✗ critical  src/auth/session.ts
    New refresh token is logged at info level — leaks a credential to logs.
  ! warning   src/auth/session.ts
    Token expiry is parsed but never validated; an expired token still passes.

2 critical issues — worth a look before committing.
```

Like the message? Commit with it:

```console
$ git gud commit
```

## Why

- **It's right there in your flow.** No web UI, no copy-paste. `git gud` is one
  command between `git add` and `git commit`.
- **Catches the dumb stuff before review does.** Leftover debug logs, removed error
  handling, a leaked secret, an off-by-one — surfaced in seconds.
- **Writes the message so you don't have to.** Conventional Commits, imperative
  mood, a body that explains *why*.
- **Scriptable.** `--json` gives you structured output for editor plugins, hooks,
  or your own tooling.

## Install

```bash
npm install -g git-gud-cli
```

Or run it without installing:

```bash
npx git-gud-cli
```

Set your Anthropic API key (get one at [console.anthropic.com](https://console.anthropic.com)):

```bash
export ANTHROPIC_API_KEY=sk-ant-...
```

Because the binary is named `git-gud`, git discovers it as a subcommand — `git gud`
and `git-gud` are the same thing.

## Usage

```
git gud [command] [options]

Commands
  review            Review the diff and suggest a commit message (default)
  commit            Suggest a message, then create the commit

Options
  -a, --all           Include unstaged tracked changes (git diff HEAD)
  -m, --message-only  Only write a commit message; skip issue-finding
      --deep          Slower, deeper review (adaptive thinking, higher effort)
      --model <id>    Claude model to use (default: claude-opus-4-8)
      --json          Output raw JSON (for scripting / editor plugins)
  -y, --yes           Skip the confirmation prompt (use with `commit`)
  -h, --help          Show help
  -v, --version       Show version
```

### Examples

```bash
# Review exactly what you're about to commit
git add -p && git gud

# Review, then commit with the suggested message (asks first)
git gud commit

# Stage everything and commit in one shot, no prompts
git gud commit -a -y

# Just a commit message, no review, as JSON
git gud --message-only --json

# Deeper review on a tricky change
git gud --deep

# Use a faster/cheaper model
git gud --model claude-haiku-4-5
```

### Use it as a pre-commit gate

`git gud review` exits with code `2` when it finds a **critical** issue, so you can
wire it into a hook or CI step:

```bash
# .git/hooks/pre-commit
git gud review || exit 1
```

## How it works

`git gud` shells out to `git diff --cached` (or `git diff HEAD` with `--all`),
sends the diff to Claude with a [structured-output](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
schema, and renders the result. Your diff goes only to the Anthropic API using your
own key — nothing is stored or sent anywhere else.

- **Default review** is fast (no extended thinking, `medium` effort).
- **`--deep`** turns on adaptive thinking and `high` effort for harder changes.
- Large diffs are truncated before sending so a giant changeset can't run away with
  your token budget.

## Requirements

- Node.js >= 18
- An Anthropic API key in `ANTHROPIC_API_KEY`

## Development

```bash
npm install
npm run build      # bundle to dist/ with tsup
npm test           # run the test suite
node dist/cli.js --help
```

## License

[MIT](LICENSE)
