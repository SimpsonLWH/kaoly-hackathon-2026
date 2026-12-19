import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import touchPlugin from "./postcss-touch";

// The app has no backend and reads no environment file: everything on screen comes from the fixtures in
// src/backend/fixtures.

export default defineConfig({
  plugins: [react()],
  envDir: false,
  css: { postcss: { plugins: [touchPlugin()] } },
  server: { port: 5173, strictPort: true },
  preview: { port: 5173, strictPort: true },
  build: { outDir: "dist", assetsDir: "assets", sourcemap: false },
});
