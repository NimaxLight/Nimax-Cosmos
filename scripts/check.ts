import { globSync, readFileSync, existsSync } from "node:fs";
import { parse } from "yaml";
import { visible, schema } from "../src/model.ts";
export const items = visible(
  globSync("**/*.md", { cwd: "src/works" }).map((file) => {
    const raw = readFileSync("src/works/" + file, "utf8");
    const data = schema.parse(parse(raw.split(/^---\s*$/m)[1] ?? ""));
    for (const image of [data.cover, data.coverBackground]) {
      if (!data.draft && image && !existsSync("public/" + image))
        throw Error(file + ": " + image);
    }
    return {
      id: file.replaceAll("\\", "/").replace(/(?:\/index)?\.md$/, ""),
      data,
    };
  }),
);
console.log(items.length, "published");
