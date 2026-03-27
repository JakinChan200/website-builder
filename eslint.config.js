import js from "@eslint/js"
import tseslint from "typescript-eslint"
import reactHooks from "eslint-plugin-react-hooks"
import reactRefresh from "eslint-plugin-react-refresh"
import prettier from "eslint-config-prettier"

export default [

  // ✅ Ignore build + config files
  {
    ignores: [
      "dist",
      "eslint.config.js",
      "vite.config.ts"
    ]
  },

  // ✅ Base JS rules (no type info)
  js.configs.recommended,

  // ✅ Typed TS rules ONLY for src
  ...tseslint.configs.recommendedTypeChecked.map(config => ({
    ...config,
    files: ["src/**/*.{ts,tsx}"]
  })),

  {
    files: ["src/**/*.{ts,tsx}"],

    languageOptions: {
      parserOptions: {
        project: "./tsconfig.app.json",
        tsconfigRootDir: import.meta.dirname
      }
    },

    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh
    },

    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": "warn"
    }
  },

  prettier
]