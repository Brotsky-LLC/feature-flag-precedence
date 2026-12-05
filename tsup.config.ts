import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts","src/cli.ts"],
  format: ["esm"],
  dts: true,
  target: "es2022",
  sourcemap: true,
  splitting: true,
});
