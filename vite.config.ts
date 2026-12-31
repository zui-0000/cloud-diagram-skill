import { defineConfig } from "vite-plus";

// スキルとして読ませるためのリンク。辿ると、skills/ の同じファイルを 2 回見てしまう
const linkedSkills = ".claude/**";

export default defineConfig({
  fmt: {
    ignorePatterns: ["**/*.{md,json,yaml,yml,svg,drawio}", linkedSkills],
    sortImports: true,
  },
  lint: {
    ignorePatterns: [linkedSkills],
    plugins: ["typescript", "oxc", "vitest"],
    rules: {
      eqeqeq: ["error", "always"],
      "prefer-const": "error",
      "typescript/consistent-type-assertions": [
        "error",
        { assertionStyle: "never" },
      ],
      "vitest/prefer-strict-equal": "error",
      "vitest/prefer-to-be": "error",
    },
    options: { typeAware: true, typeCheck: true },
  },
  test: {
    include: ["skills/**/__tests__/**/*.test.ts"],
    globals: true,
  },
});
