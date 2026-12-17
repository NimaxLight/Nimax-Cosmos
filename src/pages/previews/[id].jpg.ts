import sharp from "sharp";
import { catalog } from "../../data";

export async function getStaticPaths() {
  return (await catalog()).flatMap(({ id, data }) =>
    data.cover ? [{ params: { id }, props: { cover: data.cover } }] : [],
  );
}

export async function GET({ props }: { props: { cover: string } }) {
  const source = sharp("public/" + props.cover, { density: 144 }).autoOrient();
  const foreground = await source.clone().resize(1200, 630, { fit: "inside" }).png().toBuffer();
  const jpeg = await source.resize(1200, 630).blur(28).modulate({ brightness: 0.6 })
    .composite([{ input: foreground }]).flatten({ background: "#11101e" })
    .jpeg({ quality: 90 }).toBuffer();
  return new Response(new Uint8Array(jpeg), { headers: { "Content-Type": "image/jpeg" } });
}
