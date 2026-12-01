"use strict";
/* eslint @typescript-eslint/no-require-imports: off */

const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");

const sourceRoot = path.resolve("Designs");
const outputRoot = path.resolve("public/assets/dated-designs");
const indexPath = path.resolve("lib/dated-designs.json");
const colours = ["black", "gold", "ivory"];
const categorySlugs = new Set(["king-beds", "queen-beds", "double-beds", "triple-beds", "kids-beds", "bunk-beds"]);
const slug = (value) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function categoryFor(batchDir, batchName) {
  const metadata = path.join(batchDir, "catalogue.json");
  const explicit = fs.existsSync(metadata) ? JSON.parse(fs.readFileSync(metadata, "utf8")).category : null;
  const inferred = [...categorySlugs].find((category) => slug(batchName).includes(category));
  const category = explicit || inferred;
  if (!categorySlugs.has(category)) throw new Error(`Set a valid category in ${metadata} or include it in the dated folder name.`);
  return category;
}

async function main() {
  const rows = [];
  if (!fs.existsSync(sourceRoot)) throw new Error("Designs folder is missing.");
  for (const batchName of fs.readdirSync(sourceRoot).sort()) {
    const date = batchName.match(/\b(20\d{2}-\d{2}-\d{2})\b/)?.[1];
    const batchDir = path.join(sourceRoot, batchName);
    if (!date || !fs.statSync(batchDir).isDirectory()) continue;
    const category = categoryFor(batchDir, batchName);
    for (const designFolder of fs.readdirSync(batchDir).sort()) {
      const sourceDir = path.join(batchDir, designFolder);
      if (!fs.statSync(sourceDir).isDirectory()) continue;
      const design = designFolder.replace(/^Design\s*\d+\s*-\s*/i, "").trim();
      const designSlug = slug(design);
      if (!designSlug) throw new Error(`Invalid design folder: ${sourceDir}`);
      const inputFor = (colour, view) => {
        const webp = path.join(sourceDir, `${colour}-${view}.webp`);
        const png = path.join(sourceDir, `${colour}-${view}.png`);
        if (!fs.existsSync(webp)) return png;
        if (!fs.existsSync(png)) return webp;
        return fs.statSync(png).mtimeMs > fs.statSync(webp).mtimeMs ? png : webp;
      };
      const files = colours.flatMap((colour) => ["frame", "dressed"].map((view) => ({ colour, view, file: inputFor(colour, view) })));
      // A design becomes visible only when all three matched pairs are ready.
      if (files.some(({ file }) => !fs.existsSync(file))) {
        console.warn(`Skipping incomplete design: ${sourceDir}`);
        continue;
      }
      const destination = path.join(outputRoot, date, `${category}-${designSlug}`);
      fs.mkdirSync(destination, { recursive: true });
      const pairs = [];
      for (const colour of colours) {
        const pair = { colour };
        for (const view of ["frame", "dressed"]) {
          const input = inputFor(colour, view);
          const filename = `${colour}-${view}.webp`;
          const output = path.join(destination, filename);
          const inputStat = fs.statSync(input);
          if (!fs.existsSync(output) || fs.statSync(output).mtimeMs < inputStat.mtimeMs) {
            await sharp(input).webp({ quality: 82, effort: 5, smartSubsample: true }).toFile(output);
          }
          const meta = await sharp(output).metadata();
          if (!meta.width || !meta.height) throw new Error(`Unreadable image: ${output}`);
          pair[view] = `/assets/dated-designs/${date}/${category}-${designSlug}/${filename}`;
          pair[`${view}Dimensions`] = `${meta.width}x${meta.height}`;
        }
        if (pair.frameDimensions !== pair.dressedDimensions) throw new Error(`Mismatched dimensions: ${sourceDir}/${colour}`);
        delete pair.frameDimensions;
        delete pair.dressedDimensions;
        pairs.push(pair);
      }
      rows.push({ date, category, design, slug: `${category}-${date}-${designSlug}`, pairs });
    }
  }
  fs.writeFileSync(indexPath, JSON.stringify(rows, null, 2) + "\n");
  console.log(`Prepared ${rows.length} dated designs (${rows.length * colours.length * 2} images).`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
