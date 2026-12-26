// Draws the cards: every card is one element that glides to its place.
import { SUITS, RANKS } from "../core/recipe.js";

const SIGN = { S: "♠", H: "♥", D: "♦", C: "♣" };
export const DECK = Object.keys(SUITS).flatMap((s) => RANKS.map((r) => r + s));
const cards = new Map(); // code >> 1 → element
const $ = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

// The same cards again stay where they are and only get a clean back, so nothing flies about while somebody types.
export function lay(root, codes, symbol) {
  if (codes.length === cards.size && codes.every((c) => cards.get(c >> 1)?.parentNode === root)) { for (const c of codes) { const b = element(c).querySelector(".back"); b.className = "back"; b.replaceChildren(symbol || ""); } return; }
  root.replaceChildren(); cards.clear(); root.classList.add("fresh");
  for (const c of codes) {
    const id = c >> 1, code = DECK[id], suit = code.slice(-1), rank = code.slice(0, -1);
    const e = $("div", "card"), body = $("div", "body"), face = $("div", `face ${"HD".includes(suit) ? "red" : ""}`), back = $("div", "back", symbol || "");
    const corner = $("span", "corner"); corner.append($("b", "", rank), $("i", "", SIGN[suit])); face.append(corner, $("span", "pip", SIGN[suit]));
    body.append(face, back); e.append(body); root.append(e); cards.set(id, e);
  }
}
// Writes the friend's message on the back of one card, ready to be turned over.
export function write(c, note, by) { const b = element(c).querySelector(".back"); b.classList.add("note"); b.replaceChildren($("p", "", note), ...(by ? [$("small", "", by)] : [])); b.style.setProperty("--long", note.length > 45 ? 0.118 : note.length > 20 ? 0.145 : 0.18); }
export const LABEL = (name) => (/^\d+$/.test(name) ? `Pile ${name}` : { deck: "The cards", out: "Out" }[name] ?? name[0].toUpperCase() + name.slice(1));
export const element = (c) => cards.get(c >> 1);

// state: the piles. view: "piles", "columns" (dealt face up), "spread" (all cards of one pile side by side) or "end".
export function place(root, state, { view = "piles", pile = "deck", faces = null, numbers = false, hero = null, note = false, slow = 0 } = {}) {
  const W = root.clientWidth, H = root.clientHeight, names = Object.keys(state.piles).sort((a, b) => (a === "out") - (b === "out")), labels = [];
  const set = (c, x, y, z, { up = c & 1, scale = 1, dim = false, wait = 0, tilt = 0, n = "" } = {}) => {
    const e = element(c); e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${tilt}deg) scale(${scale})`; e.style.zIndex = z; e.style.transitionDelay = `${wait}ms`;
    e.classList.toggle("up", !!up); e.classList.toggle("dim", dim); e.classList.toggle("hero", z === 999); e.dataset.n = n;
  };
  let cw = Math.max(46, Math.min(104, W / 5.4, H / 4)); if (view === "columns") cw = Math.min(cw, (W - 24) / (names.length * 1.16));
  const ch = cw * 1.42; root.style.setProperty("--cw", `${cw}px`);
  if (view === "spread") {
    const p = state.piles[pile], n = p.length, need = Math.max(24, cw * 0.4), most = Math.max(1, Math.min(n, Math.floor((W - cw - 20) / need) + 1, n > 26 ? 13 : 99)), rows = Math.ceil(n / most), per = Math.ceil(n / rows), step = per > 1 ? Math.min(cw * 1.08, (W - cw - 20) / (per - 1)) : 0, down = rows > 1 ? Math.min(ch * 1.08, (H - ch - 20) / (rows - 1)) : 0;
    p.forEach((c, i) => { const r = Math.floor(i / per), k = i % per; set(c, W / 2 + (k - (per - 1) / 2) * step, H / 2 + (r - (rows - 1) / 2) * down, i + 1, { up: faces ?? c & 1, n: numbers ? i + 1 : "" }); });
    for (const name of names) if (name !== pile) state.piles[name].forEach((c, i) => set(c, W / 2, H + ch, i, { up: 0 }));
  } else if (view === "fan") { // the whole pack in a hand, for the first look
    const p = state.piles[pile], n = p.length, big = Math.min(2, (W * 0.3) / cw, (H * 0.62) / ch), turn = Math.min(64, n * 9), r = Math.min(W * 0.46, H * 0.95);
    p.forEach((c, i) => { const a = n > 1 ? (i / (n - 1) - 0.5) * turn : 0, t = (a * Math.PI) / 180; set(c, W / 2 + Math.sin(t) * r, H * 0.52 + (1 - Math.cos(t)) * r - r * 0.06, i + 1, { up: 0, scale: big, tilt: a }); });
  } else if (view === "columns") {
    const most = Math.max(...names.map((k) => state.piles[k].length)), down = Math.min(cw * 0.4, (H - ch - 46) / Math.max(1, most - 1)), top = Math.max(ch / 2 + 6, (H - 30 - ch - down * (most - 1)) / 2 + ch / 2);
    names.forEach((name, k) => { const x = W / 2 + (k - (names.length - 1) / 2) * cw * 1.16; state.piles[name].forEach((c, i) => set(c, x, top + i * down, i + 1, { up: 1, wait: slow * (i * names.length + k) })); labels.push([name, x, top + (state.piles[name].length - 1) * down + ch / 2 + 16]); });
  } else {
    const gap = Math.min(cw * 1.5, (W - cw - 16) / Math.max(1, names.length - 1));
    names.forEach((name, k) => {
      const x = hero === null ? W / 2 + (k - (names.length - 1) / 2) * gap : W / 2, y = H * 0.5, p = state.piles[name], n = p.length;
      p.forEach((c, i) => { const h = n - 1 - i; hero === c ? set(c, W / 2, H * (note ? 0.48 : 0.42), 999, note ? { up: 0, scale: Math.min((W * 0.72) / cw, (H * 0.9) / ch, 3) } : { up: 1, scale: 1.7 }) : set(c, x + h * 0.25, (hero === null ? y : H - ch * 0.62) - h * 0.45, h + 1, { dim: hero !== null, wait: slow * h, tilt: ((c >> 1) * 37 % 5 - 2) * 0.5 }); });
      if (hero === null) labels.push([name, x, y + ch / 2 + 18]);
    });
  }
  if (root.classList.contains("fresh")) { void root.offsetWidth; root.classList.remove("fresh"); } // new cards start in their place, they do not glide in from the corner
  root.classList.toggle("columns", view === "columns");
  root.querySelectorAll(".label").forEach((e) => e.remove());
  if (labels.length > 1) for (const [name, x, y] of labels) { const e = $("div", "label", LABEL(name)); e.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`; e.dataset.pile = name; root.append(e); }
}
