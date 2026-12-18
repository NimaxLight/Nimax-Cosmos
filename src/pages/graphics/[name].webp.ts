import sharp from "sharp";

export function getStaticPaths() {
  return ["stars", "stars-light", "orbit", "orbit-light"].map(name => ({ params: { name } }));
}

async function stars(light: boolean) {
  const tile = sharp("src/stars.svg").resize(650, 420);
  if (light) tile.negate({ alpha: false });
  const input = await tile.png().toBuffer();
  return sharp({ create: { width: 650, height: 850, channels: 4, background: "#0000" } })
    .composite([
      ...[0, 420, 840].map(top => ({ input, top, left: 0 })),
      { blend: "dest-in", input: Buffer.from(`<svg width="650" height="850" xmlns="http://www.w3.org/2000/svg">
        <linearGradient id="fade" x2="0" y2="1"><stop/><stop offset="1" stop-opacity="0"/></linearGradient>
        <rect width="100%" height="100%" fill="url(#fade)"/></svg>`) },
    ]).webp({ lossless: true }).toBuffer();
}

async function orbit(light: boolean) {
  const image = sharp("src/orbit.webp");
  const { width, height } = await image.metadata();
  // Approximate the original hue rotation, saturation and sky blend in sRGB.
  if (light) {
    const angle = 174 * Math.PI / 180;
    const c = .72 * Math.cos(angle), s = .72 * Math.sin(angle);
    const r = .213 * (1 - c), g = .715 * (1 - c), b = .072 * (1 - c);
    image.recomb([
      [r + c - .213*s, g - .715*s, b + .928*s],
      [r + .143*s, g + c + .140*s, b - .283*s],
      [r - .787*s, g + .715*s, b + c + .072*s],
    // Tint the inverted texture to match the dawn sky without a live blend layer.
    ]).linear([-.94, -.89, -.92], [240, 227, 235]);
  }
  const mask = Buffer.from(`<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
    <radialGradient id="fade"><stop offset=".61"/><stop offset="1" stop-opacity="0"/></radialGradient>
    <rect width="100%" height="100%" fill="url(#fade)"/></svg>`);
  return image.composite([{ input: mask, blend: "dest-in" }])
    .webp({ quality: 95 }).toBuffer();
}

export async function GET({ params }: { params: { name: string } }) {
  const render = params.name.startsWith("stars") ? stars : orbit;
  const data = await render(params.name.endsWith("-light"));
  return new Response(new Uint8Array(data), { headers: { "Content-Type": "image/webp" } });
}
