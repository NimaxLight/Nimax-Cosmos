import { z } from "zod";
export const types = {
  project: "Проект",
  "case-study": "Технический кейс",
  "creative-work": "Творческая работа",
  research: "Исследование",
  article: "Публикация",
};
export const categories = {
  architecture: "Архитектура",
  software: "Приложения",
  infra: "Инфраструктура",
  games: "Игры",
  music: "Музыка",
  professional: "Профессиональная деятельность",
};
export const statuses = {
  concept: "Концепция",
  experimental: "Эксперимент",
  active: "В работе",
  completed: "Завершено",
  paused: "Приостановлено",
  archived: "В архиве",
};
export const relations = {
  related: "Связано",
  "part-of": "Часть",
  "derived-from": "На основе",
  uses: "Использует",
  documents: "Описывает",
};
export const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const label = z.string().trim().min(1);
const date = z.coerce.date().optional();
export const schema = z.strictObject({
  title: label,
  summary: label.optional(),
  type: z.enum(Object.keys(types) as [keyof typeof types]),
  categories: z
    .array(z.enum(Object.keys(categories) as [keyof typeof categories]))
    .default([]),
  tags: z.array(label).default([]),
  status: z.enum(Object.keys(statuses) as [keyof typeof statuses]).optional(),
  created: date,
  published: date,
  updated: date,
  featured: z.boolean().default(false),
  draft: z.boolean().default(false),
  demo: z.boolean().default(false),
  cover: z
    .string()
    .regex(/^[\w-]+(?:\/[\w-]+)*\.(svg|png|jpe?g|webp|avif)$/)
    .optional(),
  showCoverInArticle: z.boolean().default(true),
  links: z
    .array(z.object({ title: label, url: z.url({ protocol: /^https?$/ }) }))
    .default([]),
  related: z
    .array(
      z.object({
        id: slug,
        type: z
          .enum(Object.keys(relations) as [keyof typeof relations])
          .default("related"),
      }),
    )
    .default([]),
  position: z
    .tuple([z.number().min(30).max(970), z.number().min(30).max(495)])
    .optional(),
});
export type Work = { id: string; data: z.infer<typeof schema> };
export function visible<T extends Work>(items: T[]) {
  const ids = new Set<string>();
  for (const { id } of items) {
    slug.parse(id);
    if (ids.has(id)) throw Error("Duplicate: " + id);
    ids.add(id);
  }
  for (const { id, data } of items)
    for (const link of data.related)
      if (!ids.has(link.id) || link.id === id)
        throw Error(id + " → " + link.id);
  const published = items.filter((w) => !w.data.draft);
  const allowed = new Set(published.map((w) => w.id));
  return published
    .map((w) => ({
      ...w,
      data: {
        ...w.data,
        related: w.data.related.filter((r) => allowed.has(r.id)),
      },
    }))
    .sort(
      (a, b) =>
        Number(b.data.featured) - Number(a.data.featured) ||
        a.data.title.localeCompare(b.data.title, "ru"),
    );
}
export function graph(items: Work[]) {
  const works = visible(items);
  const nodes = works.map(({ id, data }) => {
    let hash = 0;
    for (const c of id) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
    const [x, y] = data.position ?? [
      100 + (hash % 800),
      65 + ((hash >>> 10) % 420),
    ];
    return { id, x, y };
  });
  const edges = works.flatMap(({ id, data }) =>
    data.related.map((r) => ({
      from: nodes.find((n) => n.id === id)!,
      to: nodes.find((n) => n.id === r.id)!,
    })),
  );
  return { nodes, edges };
}
