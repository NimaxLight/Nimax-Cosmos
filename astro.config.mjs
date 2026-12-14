import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import { site, base } from "./address.mjs";
export default defineConfig({
  site,
  base,
  devToolbar: { enabled: false },
  trailingSlash: "always",
  integrations: [sitemap()],
});
