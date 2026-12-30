import js from "@eslint/js";
import sonarjs from "eslint-plugin-sonarjs";
import solid from "eslint-plugin-solid";
import globals from "globals";
import tseslint from "typescript-eslint";

// Same standards as party-live.
export default tseslint.config(
  { ignores: ["public/**", "**/dist/**", "**/node_modules/**"] },
  { linterOptions: { reportUnusedDisableDirectives: "error" } },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      "@typescript-eslint/explicit-module-boundary-types": "error",
      "@typescript-eslint/explicit-member-accessibility": ["error", { accessibility: "no-public" }],
      "no-restricted-syntax": [
        "error",
        { selector: "TSEnumDeclaration", message: "Use an `as const` object instead of an enum." },
        { selector: "[accessibility='private']", message: "Use a #private member instead of the private keyword." },
      ],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: { sonarjs },
    languageOptions: { globals: globals.browser },
    rules: {
      "@typescript-eslint/no-non-null-assertion": "error",
      complexity: ["error", 15],
      "sonarjs/cognitive-complexity": ["error", 15],
    },
  },
  { files: ["src/**/*.tsx"], ...solid.configs["flat/typescript"] },
);
