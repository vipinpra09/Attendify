import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  auth: false,
  functions: {
    api: {
      name: "attendify api",
      source: "functions/api/index.ts",
      env: {
        JWT_SECRET: { value: process.env.JWT_SECRET, required: true },
      },
    },
  },
  branch: (branch) => {
    if (branch.isDefault) {
      return {
        functions: {
          api: { runtime: "nodejs24" },
        },
      };
    }
    if (!branch.exists) {
      return {
        ttl: "7d",
        functions: {
          api: { runtime: "nodejs24" },
        },
      };
    }
    return {
      functions: {
        api: { runtime: "nodejs24" },
      },
    };
  },
});
