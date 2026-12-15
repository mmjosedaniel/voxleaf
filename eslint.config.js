import eslint from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import globals from "globals";
import tseslint from "typescript-eslint";

const packageInternals = {
  regex: "(?:^|/)(?:epub|shared)/(?:src|dist|test-support)(?:/|$)",
  message: "Use the package entry point or its /testing export in tests.",
};

export default tseslint.config(
  {
    ignores: [
      "**/.venv/**",
      "**/.mypy_cache/**",
      "**/.pytest_cache/**",
      "**/.ruff_cache/**",
      "**/__pycache__/**",
      "**/coverage/**",
      "**/dist/**",
      "**/node_modules/**",
      "**/src/generated/validators/standalone.ts",
      "**/src-tauri/gen/**",
      "**/target/**",
      "**/temp/**",
      "**/tmp/**",
    ],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: [
      "apps/desktop/**/*.{ts,tsx,mjs}",
      "scripts/**/*.mjs",
      "packages/*/src/**/*.ts",
    ],
    rules: {
      "no-restricted-imports": ["error", { patterns: [packageInternals] }],
    },
  },
  {
    files: ["apps/desktop/src/**/*.{ts,tsx}", "packages/*/src/**/*.ts"],
    ignores: ["**/*.test.{ts,tsx}", "apps/desktop/src/test/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [packageInternals],
          paths: ["@voxleaf/epub/testing", "@voxleaf/shared/testing"],
        },
      ],
    },
  },
  {
    files: ["scripts/**/*.mjs"],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: ["apps/desktop/**/*.{ts,tsx}"],
    languageOptions: {
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.flat.recommended.rules,
      ...reactRefresh.configs.vite.rules,
    },
  },
);
