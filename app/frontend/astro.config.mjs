// @ts-check
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

// https://astro.build/config
export default defineConfig({
  // TODO: reemplazar por el dominio real al publicar (afecta sitemap, canonical y og:image).
  site: "https://alexis-da-silva.example.com",
  output: "static",
  integrations: [sitemap()],
  build: {
    inlineStylesheets: "auto",
  },
});
