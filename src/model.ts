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
const imagePath = z.string().regex(/^[\w-]+(?:\/[\w-]+)*\.(svg|png|jpe?g|webp|avif)$/);
export const schema = z.strictObject({
  title: label,
  parent: slug.optional(),
  starLabel: label.optional(),
  timeline: z.boolean().default(false),
  mobilePosition: z
    .tuple([z.number().min(30).max(520), z.number().min(30).max(800)])
    .optional(),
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
  cover: imagePath.optional(),
  coverBackground: imagePath.optional(),
  showCoverInArticle: z.boolean().default(true),
  coverMode: z.enum(["contain", "cover", "album"]).default("contain"),
  coverBlur: z.number().min(0).max(40).optional(),
  coverPosition: z
    .enum(["top", "center", "bottom", "left", "right"])
    .default("center"),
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
}).refine(
  d => !d.coverBackground || (d.cover && d.coverMode === "album"),
  { path: ["coverBackground"], message: "Для отдельного фона нужны cover и coverMode: album" },
);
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
  const byId = new Map(items.map((w) => [w.id, w]));
  for (const work of items) {
    const seen = new Set([work.id]);
    let parent = work.data.parent;
    while (parent) {
      const owner = byId.get(parent);
      if (!owner) throw Error(work.id + ": missing parent " + parent);
      if (seen.has(parent)) throw Error(work.id + ": cycle at " + parent);
      if (!work.data.draft && owner.data.draft)
        throw Error(work.id + ": draft parent " + parent);
      seen.add(parent);
      parent = owner.data.parent;
    }
  }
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
export function levelItems<T extends Work>(items: T[], parent?: string) {
  const local = items.filter((w) => w.data.parent === parent);
  return parent
    ? local.sort(
        (a, b) =>
          (a.data.position?.[1] ?? 0) - (b.data.position?.[1] ?? 0) ||
          (a.data.position?.[0] ?? 0) - (b.data.position?.[0] ?? 0),
      )
    : local;
}
export function graph(items: Work[], parent?: string) {
  const works = levelItems(visible(items), parent);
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
    data.related
      .filter((r) => nodes.some((n) => n.id === r.id))
      .map((r) => ({
        from: nodes.find((n) => n.id === id)!,
        to: nodes.find((n) => n.id === r.id)!,
      })),
  );
  return { nodes, edges };
}

export const mapPath = (id?: string) =>
  id ? "constellation/" + id + "/" : "constellation/";
export function levels(items: Work[]) {
  return [
    ...new Set(
      items.map((w) => w.data.parent).filter((id): id is string => !!id),
    ),
  ];
}
export function descendants(items: Work[], id: string): Work[] {
  return items
    .filter((w) => w.data.parent === id)
    .flatMap((w) => [w, ...descendants(items, w.id)]);
}
export const releaseDate = (w: Work) => w.data.published ?? w.data.created;
export const formatDate = (date: Date) =>
  date.toLocaleDateString("ru-RU", { timeZone: "UTC", dateStyle: "long" });
export function chronological<T extends Work>(items: T[], newest = false) {
  return [...items].sort((a, b) => {
    const x = releaseDate(a),
      y = releaseDate(b);
    if (!x || !y) return Number(!!y) - Number(!!x) || a.id.localeCompare(b.id);
    return (
      (x.getTime() - y.getTime()) * (newest ? -1 : 1) ||
      a.id.localeCompare(b.id)
    );
  });
}
export function timeline(items: Work[]) {
  const groups = new Map<string, Work[]>();
  for (const w of chronological(items)) {
    const year = releaseDate(w)?.getUTCFullYear().toString() ?? "Без даты";
    if (!groups.has(year)) groups.set(year, []);
    groups.get(year)!.push(w);
  }
  return groups;
}
