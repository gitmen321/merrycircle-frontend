import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  root: "apps/admin",
  publicDir: "../../public",
  cacheDir: "../../node_modules/.vite-admin",
  base: "/",
  define: { "import.meta.env.VITE_APP_KIND": JSON.stringify("admin") },
  plugins: [react(), tailwind()],
  server: {
    host: "127.0.0.1",
    port: 5174,
    strictPort: true,
    proxy: { "/api": "http://127.0.0.1:8000" },
  },
  build: { outDir: "../../dist/admin", emptyOutDir: true },
});
