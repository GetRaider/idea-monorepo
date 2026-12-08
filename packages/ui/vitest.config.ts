import { defineConfig, mergeConfig } from "vitest/config";

import nextPreset from "@repo/vitest-config/next";

export default mergeConfig(
  nextPreset,
  defineConfig({
    test: {
      include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    },
  }),
);
