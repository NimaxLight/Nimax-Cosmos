import sharp from "sharp";
import { catalog } from "../../data";

export async function getStaticPaths() {
  return (await catalog()).flatMap(({ id, data }) => {
    const blur = data.coverBlur ?? 16;
    if (!data.cover || data.coverMode !== "album" || !blur) return [];
    return [{ params: { id }, props: {
      file: data.coverBackground ?? data.cover, blur, position: data.coverPosition,
    } }];
  });
}

interface Props { file: string; blur: number; position: string }

export async function GET({ props }: { props: Props }) {
  // Match the desktop card at 2x, including the overscan around the blurred area.
  const overscan = Math.round(6 * props.blur);
  const width = 752 + overscan;
  const height = 345 + overscan;
  const image = await sharp("public/" + props.file, { density: 144 })
    .autoOrient().resize(width, height, { position: props.position })
    .blur(Math.max(0.3, 2 * props.blur)).webp({ quality: 91 }).toBuffer();
  return new Response(new Uint8Array(image), { headers: { "Content-Type": "image/webp" } });
}
