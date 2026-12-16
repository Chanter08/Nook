import path from "path"
import { readFileSync, writeFileSync } from "node:fs"
import { createHash } from "node:crypto"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "nook-offline-shell",
      apply: "build",
      writeBundle(options, bundle) {
        if (!options.dir) return;
        const files = Object.keys(bundle).filter(file => !file.endsWith(".map") && file !== "push-sw.js");
        const assets = [...new Set(["/index.html", ...files.map(file => "/" + file)])];
        const template = readFileSync(path.resolve("public/push-sw.js"), "utf8");
        const version = createHash("sha256").update(JSON.stringify(assets) + template).digest("hex").slice(0, 16);
        writeFileSync(path.join(options.dir, "push-sw.js"),
          "self.__NOOK_SHELL = " + JSON.stringify({ version, assets }) + ";\n" + template);
      },
    },
  ],

  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },

  server: {
    proxy: {
      "/health": {
        target: process.env.NOOK_PREVIEW_API || "http://localhost:5030",
        changeOrigin: true,
      },
      "/api": {
        target: process.env.NOOK_PREVIEW_API || "http://localhost:5030",
        changeOrigin: true,
      },
       "/images": {
      target: process.env.NOOK_PREVIEW_API || "http://localhost:5030",
      changeOrigin: true,
    },
    },
  },
})
