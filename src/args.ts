export const DEFAULT_MODEL = "claude-opus-4-8";

export type Command = "review" | "commit" | "help" | "version";

export interface ParsedArgs {
  command: Command;
  scope: "staged" | "all";
  model: string;
  deep: boolean;
  messageOnly: boolean;
  json: boolean;
  yes: boolean;
  unknown: string[];
}

/**
 * Parse argv (without node/script). Pure and side-effect-free so it's testable.
 */
export function parseArgs(argv: string[]): ParsedArgs {
  const out: ParsedArgs = {
    command: "review",
    scope: "staged",
    model: DEFAULT_MODEL,
    deep: false,
    messageOnly: false,
    json: false,
    yes: false,
    unknown: [],
  };

  let commandSet = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === undefined) continue;
    switch (a) {
      case "review":
      case "commit":
        if (!commandSet) {
          out.command = a;
          commandSet = true;
        }
        break;
      case "-h":
      case "--help":
        out.command = "help";
        return out;
      case "-v":
      case "--version":
        out.command = "version";
        return out;
      case "-a":
      case "--all":
        out.scope = "all";
        break;
      case "--staged":
        out.scope = "staged";
        break;
      case "--deep":
        out.deep = true;
        break;
      case "--message-only":
      case "-m":
        out.messageOnly = true;
        break;
      case "--json":
        out.json = true;
        break;
      case "-y":
      case "--yes":
        out.yes = true;
        break;
      case "--model":
        out.model = argv[++i] ?? out.model;
        break;
      default:
        if (a.startsWith("--model=")) {
          out.model = a.slice("--model=".length);
        } else {
          out.unknown.push(a);
        }
    }
  }
  return out;
}

export const HELP = `git-gud — AI code review for your git diff

  Reviews your staged changes, flags issues, and writes a commit message.
  Installs as \`git-gud\`, so you can also run it as \`git gud\`.

USAGE
  git gud [command] [options]
  git-gud [command] [options]

COMMANDS
  review            Review the diff and suggest a commit message (default)
  commit            Suggest a message, then create the commit

OPTIONS
  -a, --all         Include unstaged tracked changes (git diff HEAD), not just staged
  -m, --message-only  Only write a commit message; skip issue-finding
      --deep        Slower, deeper review (adaptive thinking, higher effort)
      --model <id>  Claude model to use (default: claude-opus-4-8)
      --json        Output raw JSON (great for scripting / editor plugins)
  -y, --yes         Skip the confirmation prompt (use with \`commit\`)
  -h, --help        Show this help
  -v, --version     Show version

ENV
  ANTHROPIC_API_KEY   Required. Get one at https://console.anthropic.com

EXAMPLES
  git add -p && git gud              Review what you're about to commit
  git gud commit                     Review, then commit with the suggested message
  git gud commit -a -y               Stage everything and commit, no prompts
  git gud --message-only --json      Just a commit message, as JSON
`;
