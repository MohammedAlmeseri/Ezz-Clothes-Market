// -----------------------------
// ESLint: Next.js core web vitals + TypeScript rules; Prettier owns formatting.
// -----------------------------
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "public/**", "tests/report/**"]),
]);

export default eslintConfig;
