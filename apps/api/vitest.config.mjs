import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/__tests__/**/*.test.ts"],
    exclude: ["dist/**", "node_modules/**"],
    testTimeout: 20000,
    hookTimeout: 20000,
    env: {
      NODE_ENV: "test",
      DATABASE_URL: "postgresql://postgres:aditya@localhost:5432/sahidukkaan_test",
      JWT_SECRET: "sahidukkaan-test-jwt-secret-key-32chars",
      JWT_EXPIRES_IN: "7d",
      CORS_ORIGIN: "http://localhost:3000",
      API_BASE_URL: "http://localhost:4000",
      STORAGE_DRIVER: "local",
    },
  },
});

