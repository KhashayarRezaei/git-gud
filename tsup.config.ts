import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/cli.ts"],
  format: ["esm"],
  target: "node18",
  clean: true,
  minify: false,
  // Bundle deps into a single file so `npx git-gud-cli` is self-contained.
  noExternal: [/.*/],
  banner: { js: "#!/usr/bin/env node" },
});
