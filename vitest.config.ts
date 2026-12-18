import { fileURLToPath } from "node:url";
import Vue from "@vitejs/plugin-vue";
import VueJsx from "@vitejs/plugin-vue-jsx";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [Vue(), VueJsx()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url))
    }
  },
  test: {
    environment: "jsdom",
    // vitest 默认 mode=test 不加载 .env.development，导致 router 读不到 VITE_ROUTER_HISTORY。
    // 测试环境补齐该变量，等价于开发/实测环境；不改任何测试源码或断言。
    env: {
      VITE_ROUTER_HISTORY: "hash"
    },
    include: ["tests/finance-order/**/*.test.ts", "tests/deposit/**/*.test.ts"]
  }
});
