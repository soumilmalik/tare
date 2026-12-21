// Regenerates Life OS icons from assets/lifeos-icon.png (1024×1024): `node scripts/generate-lifeos-icons.mjs`
import sharp from "sharp";

const src = "assets/lifeos-icon.png";
const out = [
  ["public/os/icon-192.png", 192],
  ["public/os/icon-512.png", 512],
  ["app/os/apple-icon.png", 180],
  ["app/os/icon.png", 64],
];
for (const [file, size] of out) await sharp(src).resize(size, size, { kernel: "lanczos3" }).png().toFile(file);
console.log("Life OS icons generated");
