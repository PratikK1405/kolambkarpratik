import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@shared": path.resolve(__dirname, "../backend/src/shared"),
    },
  },
  server: {
    host: "localhost",
    port: 5173,
    fs: {
      allow: [".."],
    },
  },
  preview: {
    host: "localhost",
    port: 4173,
  },
});
