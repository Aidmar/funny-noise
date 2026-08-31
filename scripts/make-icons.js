/**
 * Generates the app icon set from code so the artwork stays in sync with the
 * design tokens. Run with `npm run icons`.
 *
 * The mark is the app itself in miniature: a 2x2 grid of glowing pads on black.
 */
const path = require('path');
const Jimp = require('jimp-compact');

const OUT = path.join(__dirname, '..', 'assets', 'images');

const BG = { r: 0x08, g: 0x09, b: 0x0b };
const PADS = [
  { r: 0xff, g: 0xb0, b: 0x20 }, // amber
  { r: 0xff, g: 0x3d, b: 0x8b }, // magenta
  { r: 0x24, g: 0xd3, b: 0xee }, // cyan
  { r: 0xa3, g: 0xe6, b: 0x35 }, // lime
];

/** Signed distance to a rounded rectangle; negative inside. */
function sdRoundRect(px, py, cx, cy, hw, hh, radius) {
  const dx = Math.abs(px - cx) - (hw - radius);
  const dy = Math.abs(py - cy) - (hh - radius);
  const ax = Math.max(dx, 0);
  const ay = Math.max(dy, 0);
  return Math.sqrt(ax * ax + ay * ay) + Math.min(Math.max(dx, dy), 0) - radius;
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));

/**
 * Straight-alpha source-over compositing, accumulating into `dst`.
 *
 * Doing this properly matters for the transparent variants: lerping RGB toward
 * the pad colour from black and then setting alpha separately turns every glow
 * into grey haze once the platform composites it.
 */
function over(dst, sr, sg, sb, sa) {
  if (sa <= 0) return;
  const outA = sa + dst.a * (1 - sa);
  if (outA <= 0) {
    dst.r = dst.g = dst.b = dst.a = 0;
    return;
  }
  dst.r = (sr * sa + dst.r * dst.a * (1 - sa)) / outA;
  dst.g = (sg * sa + dst.g * dst.a * (1 - sa)) / outA;
  dst.b = (sb * sa + dst.b * dst.a * (1 - sa)) / outA;
  dst.a = outA;
}

/**
 * @param size       output edge length in px
 * @param blockRatio how much of the canvas the 2x2 block spans
 * @param opts.background  paint the dark backdrop, or leave transparent
 * @param opts.monochrome  render every pad white (Android themed icons)
 */
function render(size, blockRatio, opts = {}) {
  const { background = true, monochrome = false } = opts;

  const image = new Jimp(size, size, 0x00000000);
  const block = size * blockRatio;
  const gap = block * 0.085;
  const pad = (block - gap) / 2;
  const half = pad / 2;
  const radius = pad * 0.3;
  const glowRadius = pad * 0.26;
  const origin = (size - block) / 2;

  const centres = [
    [origin + half, origin + half],
    [origin + pad + gap + half, origin + half],
    [origin + half, origin + pad + gap + half],
    [origin + pad + gap + half, origin + pad + gap + half],
  ];

  const dst = { r: 0, g: 0, b: 0, a: 0 };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;

      dst.r = background ? BG.r : 0;
      dst.g = background ? BG.g : 0;
      dst.b = background ? BG.b : 0;
      dst.a = background ? 1 : 0;

      for (let i = 0; i < 4; i++) {
        const colour = monochrome ? { r: 255, g: 255, b: 255 } : PADS[i];
        const [cx, cy] = centres[i];
        const d = sdRoundRect(px, py, cx, cy, half, half, radius);

        // Glow first, so the pad face paints over its own halo.
        if (d > 0 && d < glowRadius * 4) {
          const glow = Math.exp(-d / glowRadius) * (monochrome ? 0.1 : 0.34);
          over(dst, colour.r, colour.g, colour.b, glow);
        }

        const coverage = clamp01(0.5 - d);
        if (coverage > 0) {
          // A vertical falloff across the face reads as a lit physical pad
          // rather than a flat swatch.
          const shade = 1 - ((py - (cy - half)) / pad) * 0.28;
          over(dst, colour.r * shade, colour.g * shade, colour.b * shade, coverage);
        }
      }

      image.setPixelColor(
        Jimp.rgbaToInt(
          Math.round(clamp01(dst.r / 255) * 255),
          Math.round(clamp01(dst.g / 255) * 255),
          Math.round(clamp01(dst.b / 255) * 255),
          Math.round(clamp01(dst.a) * 255),
        ),
        x,
        y,
      );
    }
  }

  return image;
}

async function main() {
  const jobs = [
    ['icon.png', render(1024, 0.62)],
    ['favicon.png', render(96, 0.66)],
    ['android-icon-foreground.png', render(1024, 0.42, { background: false })],
    ['android-icon-monochrome.png', render(1024, 0.42, { background: false, monochrome: true })],
    ['splash-icon.png', render(512, 0.78, { background: false })],
  ];

  for (const [name, image] of jobs) {
    await image.writeAsync(path.join(OUT, name));
    console.log(`wrote ${name}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
