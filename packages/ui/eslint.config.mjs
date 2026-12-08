import { config } from "@repo/eslint-config/react-internal";
import { globalIgnores } from "eslint/config";

export default [
  globalIgnores(["dist/**", "coverage/**"]),
  ...config,
  {
    files: [".prettierrc.js"],
    languageOptions: {
      globals: {
        module: "readonly",
        require: "readonly",
      },
    },
    rules: {
      "@typescript-eslint/no-require-imports": "off",
    },
  },
  {
    rules: {
      "react/prop-types": "off",
    },
  },
];
