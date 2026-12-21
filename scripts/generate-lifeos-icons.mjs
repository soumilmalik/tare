// Regenerates Life OS icons from assets/lifeos-icon.svg: `node scripts/generate-lifeos-icons.mjs`
import { readFileSync } from "node:fs";
import sharp from "sharp";

const svg = readFileSync("assets/lifeos-icon.svg");
const out = [
  ["public/os/icon-192.png", 192],
  ["public/os/icon-512.png", 512],
  ["app/os/apple-icon.png", 180],
  ["app/os/icon.png", 64],
];
for (const [file, size] of out) await sharp(svg).resize(size, size).png().toFile(file);
console.log("Life OS icons generated");
