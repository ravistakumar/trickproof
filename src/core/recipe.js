// Reads what a chatbot wrote and turns it into a clean trick, or a list of things to fix.
import { terms, secrets } from "./table.js";

export class RecipeError extends Error { constructor(problems) { super(problems.join("\n")); this.problems = problems; } }
export const ACTIONS = ["remember", "number", "cut", "deal", "count", "lift", "move", "turn", "stack", "point", "down_under", "repeat"];
const COLOR = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v), NAME = /^[a-z]\w{0,19}$/i, MAX = 40;
const ALIAS = { choose: "remember", pick: "remember", think: "number", downunder: "down_under", gather: "stack", collect: "stack", flip: "turn", take: "lift", point_at: "point" };

// Every whole { ... } in the text, newest first: a copied chat starts with the request, and the example in it is not the answer.
// Small ones are left out, because an AI may quote a piece of its recipe afterwards. An object that never ends means the answer was cut off.
function objects(text) {
  const all = []; let start = -1, depth = 0, quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === "\\") i++; else if (c === '"') quoted = false; continue; }
    if (depth && c === '"') quoted = true;
    else if (c === "{") { if (depth || /^\{\s*["\u201c\u201d]/.test(text.slice(i, i + 80))) { if (!depth++) start = i; } }
    else if (c === "}" && depth && !--depth) all.push(text.slice(start, i + 1));
  }
  const keys = (t) => { try { return Object.keys(JSON.parse(t)); } catch { return []; } }, most = all.reduce((a, t) => (t.length > a.length ? t : a), ""), like = keys(most);
  return { whole: all.filter((t) => t.length > most.length * 0.3 || keys(t).filter((k) => like.includes(k)).length > 2).reverse(), cut: depth > 0 && all.length > 0 && text.length - start > 40 };
}
function readJson(input) {
  if (input && typeof input === "object") return input;
  const text = String(input ?? "");
  if (text.length > 200000) throw new RecipeError(["That is far too long to be a card trick."]);
  const { whole, cut } = objects(text), tries = [text, ...(cut ? [] : [...whole, ...[...text.matchAll(/```[a-z]*\s*([\s\S]*?)```/gi)].map((m) => m[1]).reverse(), text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)])];
  for (const t of tries) for (const fix of [(x) => x, (x) => x.replace(/[\u201c\u201d]/g, '"').replace(/,(\s*[}\]])/g, "$1")]) {
    try { const v = JSON.parse(fix(t.trim())); if (v && typeof v === "object") return v; } catch { /* try the next one */ }
  }
  throw new RecipeError([text.includes("{") ? "The answer is cut off or has a typing mistake in it. Ask your AI to send the whole recipe again as one JSON code block." : "There is no card trick in this text. Copy your AI's whole answer, with the part between { and }."]);
}
const text = (v, max) => (typeof v === "string" || typeof v === "number" ? String(v).replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ").trim().slice(0, max) : "");
const emoji = (v) => { const t = text(v, 40); return /^[\w\s]*$/.test(t) ? "" : [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(t)][0]?.segment ?? ""; };
export const SUITS = { S: "spades", H: "hearts", D: "diamonds", C: "clubs" };
export const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
export function cardCode(v) { const m = text(v, 30).toUpperCase().match(/^(A|[2-9]|10|J|Q|K)\s*([SHDC])$/); return m ? m[1] + m[2] : null; }
export const cardName = (code) => `${{ A: "ace", J: "jack", Q: "queen", K: "king" }[code.slice(0, -1)] ?? code.slice(0, -1)} of ${SUITS[code.slice(-1)]}`;

export function parseRecipe(input) {
  const raw = readJson(input), problems = [], numbers = new Set();
  let remembered = 0, total = 0;
  if (!Array.isArray(raw.steps) || !raw.steps.length) throw new RecipeError(['The recipe needs "steps": a list of what happens to the cards, in order.']);
  const cards = raw.cards === undefined ? 52 : Number(raw.cards);
  if (!Number.isInteger(cards) || cards < 3 || cards > 52) problems.push('"cards" should be a whole number from 3 to 52.');
  const setup = [];
  for (const x of Array.isArray(raw.setup) ? raw.setup.slice(0, 52) : []) {
    const at = Number(x?.at), card = cardCode(x?.card);
    if (!Number.isInteger(at) || at < 1 || at > cards) problems.push(`"setup" needs "at": a place from 1 to ${cards}, counted from the top.`);
    else if (!card) problems.push('A card in "setup" should look like "QH" (queen of hearts) or "10S".');
    else if (setup.some((s) => s.at === at || s.card === card)) problems.push(`"setup" uses place ${at} or card ${card} twice.`);
    else setup.push({ at, card });
  }
  const read = (list, prefix, deep) => list.map((r, i) => {
    const where = `${prefix}${i + 1}`, given = text(r?.do, 30).toLowerCase().replace(/[\s-]+/g, "_"), act = Object.hasOwn(ALIAS, given) ? ALIAS[given] : given, no = (m) => { problems.push(`${where} (${act}): ${m}`); };
    if (++total > MAX) { if (total === MAX + 1) problems.push(`That is too many steps. Use at most ${MAX}.`); return null; }
    if (!ACTIONS.includes(act)) { problems.push(`${where} has ${given ? `the action "${given}", which doesn't exist` : 'no "do"'}. Use one of: ${ACTIONS.join(", ")}.`); return null; }
    const s = { do: act };
    const pile = (key, usual) => { const v = r[key] === undefined ? usual : text(r[key], 20); if (!v || !/^\w{1,20}$/.test(v)) no(`"${key}" should be the name of a pile.`); s[key] = v; };
    const expr = (key, usual) => {
      const v = r[key] === undefined ? usual : text(r[key], 60);
      if (v === undefined || !terms(v)) { no(`"${key}" should be a number, or something like "n", "20 - n", "digits of n" or "letters of MAGIC".`); return; }
      for (const n of secrets(v)) if (!numbers.has(n)) no(`"${key}" uses "${n}", but no earlier "number" step has that name.`);
      s[key] = /^\d+$/.test(v) ? Number(v) : v;
    };
    if (["remember", "cut", "deal", "count", "lift", "move", "turn", "down_under"].includes(act)) pile("pile", "deck");
    if (act === "remember") {
      remembered++;
      if (r.at === undefined || ["any", "top", "bottom"].includes(r.at)) s.at = r.at ?? "any"; else { expr("at"); if (r.from === "bottom") s.from = "bottom"; }
      if (deep) no("this can't be inside a repeat. Your friend remembers one card, once.");
    }
    if (act === "number") {
      s.name = text(r.name, 20) || "n"; s.from = Number(r.from ?? 1); s.to = Number(r.to ?? 10);
      if (!NAME.test(s.name)) no('"name" should be a short word, such as "n".'); else if (numbers.has(s.name)) no(`the name "${s.name}" is already used.`);
      if (!Number.isInteger(s.from) || !Number.isInteger(s.to) || s.from < 0 || s.to > 100 || s.to <= s.from) no('"from" and "to" should be whole numbers, such as 1 and 10.');
      numbers.add(s.name); if (deep) no("this can't be inside a repeat.");
    }
    if (act === "deal") { s.into = Number(r.into ?? 3); if (!Number.isInteger(s.into) || s.into < 2 || s.into > 10) no('"into" should be 2 to 10 piles.'); if (r.show === true) s.show = true; }
    if (act === "count" || act === "lift") { expr("cards"); pile("to"); }
    if (act === "move") { expr("cards", "1"); if (r.from === "bottom") s.from = "bottom"; }
    if (act === "turn") { if (r.cards === "all") s.cards = "all"; else expr("cards", "1"); }
    if (act === "down_under") { s.first = r.first === "under" ? "under" : "down"; s.left = Number(r.left ?? 1); if (!Number.isInteger(s.left) || s.left < 1) no('"left" should be how many cards are left at the end.'); }
    if (act === "point") { s.piles = (Array.isArray(r.piles) ? r.piles : []).map((p) => text(p, 20)); if (s.piles.length < 2) no('"piles" should list at least two piles to choose from.'); }
    if (act === "stack") {
      if (r.piles === "any") s.piles = "any"; else { s.piles = (Array.isArray(r.piles) ? r.piles : []).map((p) => text(p, 20)); if (s.piles.length < 2) no('"piles" should list the piles from top to bottom, for example ["other", "theirs", "other"].'); if (s.piles.filter((p) => p === "theirs").length > 1) no('"theirs" can be used once.'); if (s.piles.includes("other") && !s.piles.includes("theirs")) no('"other" only works together with "theirs".'); if (s.piles.includes("theirs") && !remembered) no('"theirs" is the pile with your friend\'s card, but they haven\'t remembered one yet.'); }
      pile("to", "deck");
    }
    if (act === "repeat") {
      s.times = r.times === "any" ? "any" : Number(r.times);
      if (s.times !== "any" && (!Number.isInteger(s.times) || s.times < 2 || s.times > 10)) no('"times" should be "any" (as often as your friend likes) or a number from 2 to 10.');
      if (deep) no("a repeat can't be inside another repeat.");
      if (!Array.isArray(r.steps) || !r.steps.length) { no('it needs its own "steps".'); s.steps = []; } else s.steps = read(r.steps, `${where}, step `, true).filter(Boolean);
    }
    const line = text(r.say, 200); if (line) s.say = line;
    return s;
  });
  const steps = read(raw.steps, "Step ", false), e = raw.reveal ?? {}, reveal = {}, known = cardCode(e.card);
  if (raw.reveal === undefined) problems.push('The recipe needs "reveal": which card you turn over at the end.');
  else {
    reveal.pile = text(e.pile, 20) || "deck"; reveal.card = known ?? "theirs";
    if (known) { reveal.known = setup.findIndex((x) => x.card === known); if (reveal.known < 0) problems.push(`The reveal promises ${known}, but "setup" doesn't put that card in the deck.`); }
    else if (e.card !== undefined && e.card !== "theirs") problems.push('"card" in "reveal" should be "theirs", or a card from "setup" such as "QH".');
    if (["top", "bottom", "odd"].includes(e.at)) reveal.at = e.at;
    else { const v = text(e.at, 40), t = terms(v); if (!t) problems.push('"at" in "reveal" should be a place from the top, "top", "bottom" or "odd".'); else if (secrets(v).length) problems.push(`You can't use "${secrets(v)[0]}" in the reveal: only your friend knows that number.`); else reveal.at = /^\d+$/.test(v) ? Number(v) : v; }
    if (e.from === "bottom") reveal.from = "bottom";
    const line = text(e.say, 200); if (line) reveal.say = line;
  }
  if (!remembered && !known) problems.push('Nobody remembers a card. Add a "remember" step, or let the reveal be a prepared card from "setup".');
  if (remembered > 1) problems.push("Your friend can remember only one card.");
  if (problems.length) throw new RecipeError(problems);
  const recipe = { name: text(raw.name, 60) || "A trick with no name", cards, setup, steps, reveal }, intro = text(raw.intro, 240), look = {};
  if (intro) recipe.intro = intro;
  for (const k of ["table", "back"]) if (raw.look?.[k] !== undefined) { if (COLOR(raw.look[k])) look[k] = raw.look[k]; else throw new RecipeError([`"${k}" in "look" should look like "#24463f".`]); }
  const symbol = emoji(raw.look?.symbol); if (symbol) look.symbol = symbol;
  if (Object.keys(look).length) recipe.look = look;
  return recipe;
}
