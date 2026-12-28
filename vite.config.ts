import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  define: { "import.meta.env.VITE_APP_KIND": JSON.stringify("web") },
  root: "apps/web",
  publicDir: "../../public",
  cacheDir: "../../node_modules/.vite-web",
  plugins: [react(), tailwind()],
  server: {
    headers: {
      "Referrer-Policy": "no-referrer-when-downgrade",
      "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
    },
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    proxy: { "/api": "http://127.0.0.1:8000" },
  },
  build: { outDir: "../../dist/web", emptyOutDir: true },
});
