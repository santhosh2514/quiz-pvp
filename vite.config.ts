import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Keep the browser's own address, because the server refuses requests from other origins.
const worker = { target: "http://localhost:8787", changeOrigin: false, ws: true };
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true, proxy: { "/api": worker, "/ws": worker } },
});
