import { getCollection } from "astro:content";
import { visible, descendants } from "./model";
export async function catalog() {
  const works = await getCollection("works");
  const preview = import.meta.env.DEV && import.meta.env.MUSIC_PREVIEW === "1";
  if (!preview) return visible(works);
  visible(works); // Validate the full tree before traversing draft branches.
  const branch = new Set(descendants(works, "music-path").map((w) => w.id));
  return visible(
    works.map((w) =>
      branch.has(w.id) ? { ...w, data: { ...w.data, draft: false } } : w,
    ),
  );
}
export const url = (path = "") =>
  import.meta.env.BASE_URL.replace(/\/$/, "") + "/" + path;
