import sharp, { type OutputInfo } from "sharp";
import { toMarketplaceJpeg } from "./listing-export.service";

const SIZE = 2000;
const MARGIN = 110;
const GAP = 90;

/** Tight crop around the product of a finished pure-white shot (near-white border trimmed). */
async function trimWhite(buffer: Buffer): Promise<Buffer> {
  try {
    return await sharp(buffer).trim({ background: "#ffffff", threshold: 18 }).toBuffer();
  } catch {
    return buffer;
  }
}

/**
 * Places two finished pure-white shots (front, back) side by side on #FFFFFF at the same height,
 * with even margins. No AI: both inputs were already generated and judged.
 */
export async function composeFrontBack(front: Buffer, back: Buffer): Promise<Buffer> {
  const [f, b] = await Promise.all([trimWhite(front), trimWhite(back)]);
  const slotWidth = Math.floor((SIZE - MARGIN * 2 - GAP) / 2);
  const slotHeight = SIZE - MARGIN * 2;

  const [fm, bm] = await Promise.all([sharp(f).metadata(), sharp(b).metadata()]);
  // One shared scale so the two views keep their true relative size.
  const scale = Math.min(
    slotWidth / (fm.width || 1),
    slotHeight / (fm.height || 1),
    slotWidth / (bm.width || 1),
    slotHeight / (bm.height || 1)
  );
  const resize = (input: Buffer, w = 1, h = 1) =>
    sharp(input)
      .resize(Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)))
      .toBuffer({ resolveWithObject: true });
  const [fr, br] = await Promise.all([resize(f, fm.width, fm.height), resize(b, bm.width, bm.height)]);

  const place = (img: { data: Buffer; info: OutputInfo }, slotLeft: number) => ({
    input: img.data,
    left: slotLeft + Math.round((slotWidth - img.info.width) / 2),
    top: MARGIN + Math.round((slotHeight - img.info.height) / 2),
  });

  const canvas = await sharp({
    create: { width: SIZE, height: SIZE, channels: 3, background: { r: 255, g: 255, b: 255 } },
  })
    .composite([place(fr, MARGIN), place(br, MARGIN + slotWidth + GAP)])
    .png()
    .toBuffer();

  return toMarketplaceJpeg(canvas);
}
