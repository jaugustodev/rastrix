import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    projects: [
      {
        test: {
          name: "unit",
          include: ["test/**/*.test.ts"],
          exclude: ["test/aws/**"],
        },
      },
      {
        test: {
          name: "aws",
          include: ["test/aws/**/*.test.ts"],
        },
      },
    ],
  },
});
