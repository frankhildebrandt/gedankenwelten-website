import { mkdir, readFile } from "node:fs/promises";
import { build } from "esbuild";
import sharp from "sharp";
import { bakeMaterial, type Sampler } from "slop3.js/materials";
import { marble, oak, planks } from "slop3.js/materials/presets";

const ziel = "public/raum/bau";
await mkdir(ziel, { recursive: true });

/** Bake once at build time. RGB encodes tangent normals, alpha carries linear roughness. */
async function belag(name: string, muster: Sampler) {
  const width = 768;
  const raw = { width, height: width, channels: 4 } as const;
  const { color, normal, roughness } = bakeMaterial(muster, {
    width, maps: ["color", "normal", "roughness"], normalStrength: .48,
  });
  for (let i = 0; i < roughness.length; i++) normal[4 * i + 3] = roughness[i];
  await sharp(color, { raw }).removeAlpha().webp({ quality: 92 }).toFile(`${ziel}/${name}.webp`);
  await sharp(normal, { raw }).webp({ lossless: true }).toFile(`${ziel}/${name}-relief.webp`);
}

await belag("parkett", planks({ seed: 37, dark: [55, 28, 16], light: [161, 107, 64] }));
await belag("stein", marble({ seed: 19, dark: [88, 74, 63], light: [226, 220, 205] }));
const eiche = oak({ seed: 16, dark: [48, 20, 9], light: [189, 116, 57] });
const { color } = bakeMaterial(eiche, { width: 512, maps: ["color"] });
await sharp(color, { raw: { width: 512, height: 512, channels: 4 } })
  .removeAlpha().webp({ quality: 94 }).toFile(`${ziel}/eiche.webp`);

await build({
  entryPoints: ["src/raum/technik.ts"], outdir: ziel,
  banner: { js: "/*! slop3.js\n" + await readFile("node_modules/slop3.js/LICENSE", "utf8") + "*/" },
  bundle: true, format: "esm", external: ["three"],
});
