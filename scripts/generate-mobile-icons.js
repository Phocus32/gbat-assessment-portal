"use strict";

const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const root = path.join(__dirname, "..");
const svgPath = path.join(root, "assets", "logo.svg");

// The source logo has rounded corners (rx="16"). Home screen icons must be
// full-bleed squares, so remove the radius before rasterizing.
let svg = fs.readFileSync(svgPath, "utf8").replace('rx="16"', "");

async function main() {
  for (const size of [192, 512]) {
    await sharp(Buffer.from(svg)).resize(size).toFile(path.join(root, "public", `icon-${size}.png`));
  }
  await sharp(Buffer.from(svg)).resize(180).toFile(path.join(root, "public", "apple-touch-icon.png"));
  console.log("wrote public icons");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
