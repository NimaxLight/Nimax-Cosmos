import type { MdastPluginDefinition } from "satteri";
import { z } from "zod";
import { parse } from "yaml";
import { existsSync } from "node:fs";
import { base } from "../../address.mjs";
import { youtubeId } from "./id.ts";

const text = z.string().trim().min(1);
const local = z
  .string()
  .regex(/^[\w-]+(?:\/[\w-]+)*\.(?:png|webp|jpe?g|avif|svg)$/)
  .refine((path) => existsSync("public/" + path), "Файл не найден в public/");
const image = z.strictObject({
  src: local,
  alt: text,
  caption: text.optional(),
});
const block = z.union([
  image.extend({ wide: z.boolean().optional() }),
  z.strictObject({
    gallery: z.array(image).min(2),
    wide: z.boolean().optional(),
  }),
  z.strictObject({
    youtube: z.string().regex(youtubeId),
    title: text,
    description: text.optional(),
    poster: local.optional(),
  }),
]);

function escape(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
function asset(path: string) {
  return escape(base.replace(/\/$/, "") + "/" + path);
}

function figure(item: z.infer<typeof image>) {
  const src = asset(item.src);
  return `<figure>
  <a href="${src}" target="_blank" rel="noopener" title="Открыть изображение в новой вкладке">
    <img loading="lazy" decoding="async" src="${src}" alt="${escape(item.alt)}">
  </a>
  ${item.caption ? `<figcaption>${escape(item.caption)}</figcaption>` : ""}
</figure>`;
}

export function renderMedia(source: string) {
  const data = block.parse(
    parse(source, { schema: "failsafe", customTags: ["bool"] }),
  );
  if ("youtube" in data) {
    const title = escape(data.title);
    const poster = data.poster
      ? `<img src="${asset(data.poster)}" loading="lazy" alt="">`
      : "";
    return `<figure class="media film">
  <div class="screen" data-youtube="${data.youtube}" data-title="${title}">
    ${poster}
    <button hidden type="button" aria-label="Загрузить видео YouTube — ${title}">
      <span aria-hidden="true">▶</span> Загрузить видео
    </button>
  </div>
  <figcaption>
    <strong>${title}</strong>
    ${data.description ? `<p>${escape(data.description)}</p>` : ""}
    <a href="https://www.youtube.com/watch?v=${data.youtube}" target="_blank" rel="noopener noreferrer">Смотреть на YouTube ↗</a>
  </figcaption>
</figure>`;
  }
  const images = "gallery" in data ? data.gallery : [data];
  return `<div class="media${data.wide ? " wide" : ""}${images.length > 1 ? " gallery" : ""}">${images.map(figure).join("")}</div>`;
}

export const mediaPlugin: MdastPluginDefinition = {
  name: "cosmos-media",
  html(node, ctx) {
    if (/<iframe\b/i.test(node.value))
      throw Error(`${ctx.fileURL}: iframe запрещён, используйте блок media`);
  },
  code(node, ctx) {
    if (node.lang !== "media") return;
    try {
      ctx.replaceNode(node, { type: "html", value: renderMedia(node.value) });
    } catch (error) {
      throw Error(`${ctx.fileURL} · media: ${error}`, { cause: error });
    }
  },
};
