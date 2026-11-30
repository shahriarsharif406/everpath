import { defineConfig } from "vite";
import preact from "@preact/preset-vite";
import { VitePWA } from "vite-plugin-pwa";
import { viteSingleFile } from "vite-plugin-singlefile";

const single = process.env.SINGLE === "1"; // one self-contained HTML file for quick sharing
const base = process.env.BASE_PATH ?? "/"; // e.g. /everpath/ for GitHub Pages

export default defineConfig({
  base,
  plugins: [
    preact(),
    ...(single
      ? [viteSingleFile()]
      : [VitePWA({
          registerType: "autoUpdate",
          includeAssets: ["icons/icon.svg"],
          manifest: {
            name: "Everpath", short_name: "Everpath", description: "A personal, offline-first emergency plan.",
            theme_color: "#5B3DF5", background_color: "#5B3DF5", display: "standalone", start_url: base, scope: base,
            icons: [{ src: `${base}icons/icon.svg`, sizes: "any", type: "image/svg+xml", purpose: "any maskable" }],
          },
          workbox: { globPatterns: ["**/*.{js,css,html,svg,woff2,woff,json}"], navigateFallback: `${base}index.html`, cleanupOutdatedCaches: true, maximumFileSizeToCacheInBytes: 3_000_000 },
        })]),
  ],
  build: single
    ? { target: "es2022", outDir: "dist-single", assetsInlineLimit: 100_000_000, cssCodeSplit: false, chunkSizeWarningLimit: 5000, rollupOptions: { output: { inlineDynamicImports: true } } }
    : { target: "es2022", chunkSizeWarningLimit: 800 },
});
