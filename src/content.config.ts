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
    schema,
  }),
};
