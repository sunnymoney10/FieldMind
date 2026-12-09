// FieldMind logo: one source for every file. The idea never changes: one continuous brain line that ends in a
// citron beacon, "the brains of the operation". Run `node design-system/logo-build.cjs` after editing.
// Writes the SVGs, then renders the PNGs with the pre-installed Chromium (Playwright).
const fs = require("fs"), path = require("path");
const R = path.join(__dirname, "..");

// The line, on a 120 grid. Tail at bottom left, five lobes clockwise, then the inner hook into the beacon.
// 2026-12 refinement: the hook's curves are opened up so the line no longer pinches where it turns.
const MARK = "M36 100 C 30 92 18 92 13 80 C 4 70 8 54 19 50 C 16 34 32 24 46 29 C 52 16 76 15 82 28 C 98 24 113 38 106 54 C 117 62 112 82 96 84 C 92 96 72 98 66 88 C 62 80 74 77 77 69 C 80 60 73 51 63 53 C 55 55 49 54 48 49";
const DOT = [48, 48];
const C = { pink: "#FF3D8C", pinkHi: "#FF5FA2", pinkLo: "#EC2F7E", ink: "#1C2022", inkHi: "#2C3236", inkLo: "#131618", citron: "#DCEF55", citronHi: "#ECF98C", citronLo: "#C8DB3F" };
// The mark's own center (measured stroke bounds); every file scales around it so the mark sits optically centered.
const CX = 60, CY = 59.4;
const place = (scale, lift = 1) => `translate(${(CX - scale * CX).toFixed(2)} ${(CY - scale * CY - lift).toFixed(2)}) scale(${scale})`;

function defs(id, { bg, glow }) {
  return `<defs>
  <linearGradient id="${id}s" x1="0" y1="18" x2="0" y2="104" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.pinkHi}"/><stop offset=".55" stop-color="${C.pink}"/><stop offset="1" stop-color="${C.pinkLo}"/></linearGradient>
  <radialGradient id="${id}d" cx="${DOT[0] - 3}" cy="${DOT[1] - 3}" r="13" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.citronHi}"/><stop offset=".55" stop-color="${C.citron}"/><stop offset="1" stop-color="${C.citronLo}"/></radialGradient>
  ${glow ? `<radialGradient id="${id}g" cx="${DOT[0]}" cy="${DOT[1]}" r="24" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.citron}" stop-opacity=".38"/><stop offset="1" stop-color="${C.citron}" stop-opacity="0"/></radialGradient>` : ""}
  ${bg ? `<radialGradient id="${id}b" cx="60" cy="34" r="96" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.inkHi}"/><stop offset=".6" stop-color="${C.ink}"/><stop offset="1" stop-color="${C.inkLo}"/></radialGradient>` : ""}
</defs>`;
}
// The mark itself. ring: an ink ring around the dot so it reads on light grounds. flat: no gradients (tiny sizes).
// pulse: the beacon's rings. Rings appear only where they move (the route's next stop); still marks stay clean,
// the brain line and the lit beacon with its glow. Kept as an option, empty by design.
const PULSE = [];
function mark(id, { width, ring, glow, flat, pulse, dot = 10 }) {
  const stroke = flat ? C.pink : `url(#${id}s)`, fill = flat ? C.citron : `url(#${id}d)`;
  return `${pulse ? PULSE.map(([r, o]) => `<circle cx="${DOT[0]}" cy="${DOT[1]}" r="${r}" fill="none" stroke="${C.citron}" stroke-width="${(1.55 / pulse).toFixed(2)}" stroke-opacity="${o}"/>`).join("") : ""}${glow ? `<circle cx="${DOT[0]}" cy="${DOT[1]}" r="24" fill="url(#${id}g)"/>` : ""}<path d="${MARK}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>${ring ? `<circle cx="${DOT[0]}" cy="${DOT[1]}" r="${dot + 3.5}" fill="${C.ink}"/>` : ""}<circle cx="${DOT[0]}" cy="${DOT[1]}" r="${dot}" fill="${fill}"/>`;
}
const svg = (label, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="${label}">${body}</svg>\n`;

const files = {
  // Home Screen icon: full bleed (iOS and Android round the corners), lit ink ground, the beacon pulsing out from under the line.
  "icons/icon.svg": svg("FieldMind", `${defs("i", { bg: 1, glow: 1 })}<rect width="120" height="120" fill="url(#ib)"/><g transform="${place(0.7)}">${mark("i", { width: 15, glow: 1, pulse: 0.7 })}</g>`),
  // Maskable: the mark stays inside the 80% safe circle whatever shape the launcher cuts.
  "icons/icon-maskable.svg": svg("FieldMind", `${defs("m", { bg: 1, glow: 1 })}<rect width="120" height="120" fill="url(#mb)"/><g transform="${place(0.56)}">${mark("m", { width: 15, glow: 1, pulse: 0.56 })}</g>`),
  // Browser tab: the mark alone, a heavier line for 16-32 px, ink ring so the dot reads on light and dark tabs.
  "icons/favicon.svg": svg("FieldMind", `<g transform="${place(0.92, 0)}">${mark("f", { width: 17, ring: 1, flat: 1, dot: 10.5 })}</g>`),
  "design-system/assets/Logos/favicon.svg": null, // same as icons/favicon.svg
  "design-system/assets/Logos/brain-mark.svg": svg("FieldMind", `${defs("k", {})}<g transform="${place(0.92, 0)}">${mark("k", { width: 15, ring: 1 })}</g>`),
  "design-system/assets/Logos/brain-mark-on-carbon.svg": svg("FieldMind", `${defs("c", { bg: 1, glow: 1 })}<rect width="120" height="120" fill="url(#cb)"/><g transform="${place(0.86)}">${mark("c", { width: 15, glow: 1, pulse: 0.86 })}</g>`),
  "design-system/assets/Logos/app-icon.svg": svg("FieldMind app icon", `${defs("a", { bg: 1, glow: 1 })}<rect width="120" height="120" rx="27" fill="url(#ab)"/><g transform="${place(0.7)}">${mark("a", { width: 15, glow: 1, pulse: 0.7 })}</g>`),
  // Research button: the mark on a pink disc, so the line turns ink and the dot keeps its signal.
  "design-system/assets/Logos/research-button.svg": svg("Research", `<circle cx="60" cy="60" r="60" fill="${C.pink}"/><g transform="${place(0.64)}"><path d="${MARK}" fill="none" stroke="${C.ink}" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${DOT[0]}" cy="${DOT[1]}" r="10" fill="${C.citron}"/></g>`),
};
files["design-system/assets/Logos/favicon.svg"] = files["icons/favicon.svg"];

// 16 px cut: same line, heavier, with a bigger point so the signal still reads at tab size. Rendered only, not saved as an SVG.
const SMALL = svg("FieldMind", `<g transform="${place(0.94, 0)}"><path d="${MARK}" fill="none" stroke="${C.pink}" stroke-width="21" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${DOT[0]}" cy="${DOT[1]}" r="20" fill="${C.ink}"/><circle cx="${DOT[0]}" cy="${DOT[1]}" r="14" fill="${C.citron}"/></g>`);

// PNGs: exact pixel sizes, rendered from the SVGs above.
const PNGS = [
  ["icons/icon.svg", "icons/icon-180.png", 180], ["icons/icon.svg", "icons/icon-192.png", 192],
  ["icons/icon.svg", "icons/icon-512.png", 512], ["icons/icon.svg", "icons/icon-1024.png", 1024],
  ["icons/icon-maskable.svg", "icons/icon-maskable-512.png", 512],
  ["icons/favicon.svg", "icons/favicon-32.png", 32], [SMALL, "icons/favicon-16.png", 16],
];

module.exports = { MARK, DOT, files };
if (require.main === module) (async () => {
  for (const [f, body] of Object.entries(files)) fs.writeFileSync(path.join(R, f), body);
  const { chromium } = require("playwright");
  const b = await chromium.launch();
  for (const [src, out, s] of PNGS) {
    const p = await b.newPage({ viewport: { width: s, height: s } });
    const data = Buffer.from(src.startsWith("<") ? src : fs.readFileSync(path.join(R, src))).toString("base64");
    await p.setContent(`<html><body style="margin:0;background:transparent"><img src="data:image/svg+xml;base64,${data}" style="width:${s}px;height:${s}px;display:block"></body></html>`);
    await p.waitForFunction(() => document.images[0].complete);
    await p.screenshot({ path: path.join(R, out), omitBackground: true });
    await p.close();
  }
  await b.close();
  console.log("Wrote", Object.keys(files).length, "SVGs and", PNGS.length, "PNGs");
})();
