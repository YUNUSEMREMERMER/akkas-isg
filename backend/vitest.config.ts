import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    // Testler aynı veritabanını kullandığı için sırayla çalışır
    fileParallelism: false,
    testTimeout: 20000,
    env: {
      NODE_ENV: "test",
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/akkas_isg_test",
      JWT_ACCESS_SECRET: "test-secret-test-secret-test-secret-123",
      MEDIA_SIGNING_SECRET: "test-media-secret-test-media-secret-12",
      STORAGE_DIR: "tests/.storage",
      PUBLIC_BASE_URL: "",
    },
  },
});
