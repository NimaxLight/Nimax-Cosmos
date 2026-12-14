import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import { site, base } from "./address.mjs";
import { satteri } from "@astrojs/markdown-satteri";
import { mediaPlugin } from "./src/media/markdown.ts";
export default defineConfig({
  site,
  base,
  markdown: { processor: satteri({ mdastPlugins: [mediaPlugin] }) },
  devToolbar: { enabled: false },
  trailingSlash: "always",
  integrations: [sitemap()],
});
