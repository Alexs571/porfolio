// Optimiza los recursos originales de ../../recursos hacia public/.
// Uso: npm run optimize:assets
import sharp from "sharp";
import { optimize } from "svgo";
import { readFile, writeFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const recursos = path.resolve(root, "../../recursos");
const out = path.join(root, "public");
const kb = async (f) => ((await stat(f)).size / 1024).toFixed(1) + " KB";

// 1) Retrato -> recorte cuadrado centrado en el rostro (hombros incluidos), AVIF + WebP.
const src = path.join(recursos, "retrato.jpg");
const { width, height } = await sharp(src).metadata();
const side = 1560;
const crop = { left: 113, top: 170, width: side, height: side };
if (crop.left + side > width || crop.top + side > height) throw new Error("Recorte fuera de la imagen");
for (const size of [96, 192]) {
  const base = sharp(src).rotate().extract(crop).resize(size, size, { kernel: "lanczos3" });
  const avif = path.join(out, `alexis-da-silva-${size}.avif`);
  const webp = path.join(out, `alexis-da-silva-${size}.webp`);
  await base.clone().avif({ quality: 55, effort: 6 }).toFile(avif);
  await base.clone().webp({ quality: 80, effort: 6 }).toFile(webp);
  console.log(`retrato ${size}px  avif ${await kb(avif)}  webp ${await kb(webp)}`);
}

// 2) Pieza 3D: SVG optimizado conservando viewBox y accesibilidad.
const svgIn = await readFile(path.join(recursos, "pieza-3d.svg"), "utf8");
const result = optimize(svgIn, {
  multipass: true,
  plugins: [{ name: "preset-default", params: { overrides: { cleanupIds: false } } }],
});
const svgOut = path.join(out, "pieza-3d.svg");
await writeFile(svgOut, result.data);
console.log(`pieza-3d.svg  ${(Buffer.byteLength(svgIn) / 1024).toFixed(1)} KB -> ${await kb(svgOut)}`);
