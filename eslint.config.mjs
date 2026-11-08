import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    "dist/**",
    ".vinext/**",
    ".wrangler/**",
    ".sites-runtime/**",
    "outputs/**",
    "work/**",
  ]),
  {
    rules: {
      // `const { omitted: _omitted, ...rest } = value` is used to drop fields.
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { ignoreRestSiblings: true, argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      // Figures are private R2 objects served through authenticated /api/media and
      // blob previews; next/image optimisation does not apply on this Worker runtime.
      "@next/next/no-img-element": "off",
    },
  },
]);

export default eslintConfig;
