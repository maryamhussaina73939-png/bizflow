import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
const target = "http://localhost:4000";
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { "/api": target, "/socket.io": { target, ws: true } } },
  build: { rollupOptions: { output: { manualChunks: { charts: ["recharts"], vendor: ["react", "react-dom", "react-router-dom", "@tanstack/react-query", "motion"] } } } },
});
