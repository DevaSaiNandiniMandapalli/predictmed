import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([".next/**", "node_modules/**", "playwright-report/**", "test-results/**", "next-env.d.ts"]),
  {
    // Deliberate patterns: reading localStorage / URL query after mount so server and
    // client markup match, and the data hook's deliberate reset when no path is given.
    rules: { "react-hooks/set-state-in-effect": "warn" },
  },
]);
