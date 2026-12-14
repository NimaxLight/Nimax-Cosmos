import { getCollection } from "astro:content";
import { visible } from "./model";
export const catalog = async () => visible(await getCollection("works"));
export const url = (path = "") =>
  import.meta.env.BASE_URL.replace(/\/$/, "") + "/" + path;
