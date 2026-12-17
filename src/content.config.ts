import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { schema } from "./model";
export const collections = {
  works: defineCollection({
    loader: glob({
      pattern: "**/*.md",
      base: "./src/works",
      generateId: ({ entry }) => entry.replace(/(?:\/index)?\.md$/, ""),
    }),
    // Keep this file in sync with model migrations so Astro invalidates old
    // collection entries. Calendar dates are now ISO strings, not Date objects.
    schema,
  }),
};
