import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';

// The homepage hero composed for social previews.
export const GET = async () => {
  const capture = await readFile(resolve(process.cwd(), 'src/assets/homepage-og-capture.png'));
  const png = await sharp(capture)
    .resize(1200, 630)
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toBuffer();
  return new Response(new Uint8Array(png), {
    headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=3600' },
  });
};
