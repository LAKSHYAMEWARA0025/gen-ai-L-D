import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The browser calls /api on the Vite dev server, which forwards to the Express API.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true, proxy: { "/api": "http://localhost:4000" } },
});
