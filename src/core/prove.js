// Plays a trick through everything the friend could do, and checks that the ending is right every time.
import { choices, apply, fromTop, TrickError, ord, plural, laid } from "./table.js";

export const MAX_STATES = 60000;
const ANY = 0, THEIRS = 1; // unknown cards all look the same to the prover; the friend's card and prepared cards don't
const theirs = (c) => c >> 1 === THEIRS;

export function start(recipe, cards = null) {
  const deck = cards ?? Array.from({ length: recipe.cards }, (_, i) => { const k = recipe.setup.findIndex((x) => x.at === i + 1); return (k < 0 ? ANY : k + 2) * 2; });
  return { piles: { deck }, vars: {} };
}
// Two tables that look the same have the same future, so only one has to be played on.
const key = (s) => `${Object.entries(s.piles).map(([k, p]) => `${k}:${p.join()}`).sort().join("|")}/${JSON.stringify(s.vars)}/${s.marked ?? ""}`;
const say = {
  number: (step, c) => `thinks of ${c}`,
  remember: (step, c) => (step.at === "any" ? `remembers the ${ord(c + 1)} card from the top` : null),
  cut: (step, c) => (c ? `cuts ${plural(c, "card")}` : "doesn't cut"),
  point: (step, c) => `points at pile ${c}`,
  stack: (step, c) => (Array.isArray(c) ? `stacks the piles ${c.join(", ")}` : null),
};
function merge(map, s) { const k = key(s), old = map.get(k); if (old) old.ways += s.ways; else { map.set(k, s); if (map.size > MAX_STATES) throw new TrickError("there are too many different ways it can go to play them all. Use fewer cards or fewer free choices"); } return !old; }

function play(states, step, where) {
  const next = new Map();
  for (const s of states) {
    try {
      const list = choices(s, step, theirs) ?? [null];
      for (const c of list) {
        const t = apply(s, step, c), told = c === null ? null : say[step.do]?.(step, c);
        t.path = told ? [...s.path, told] : s.path;
        if (step.do === "remember") {
          const [name, i] = t.spot; delete t.spot;
          if (t.piles[name][i] >> 1 !== ANY) { t.marked = t.piles[name][i] >> 1; }
          t.piles = { ...t.piles, [name]: t.piles[name].map((x, j) => (j === i ? THEIRS * 2 + (x & 1) : x)) };
        }
        merge(next, t);
      }
    } catch (e) { if (e instanceof TrickError && !e.told) { e.message = `${where}: ${e.message}.${s.path.length ? ` This happens when your friend ${s.path.join(", then ")}.` : ""}`; e.told = true; } throw e; }
  }
  return [...next.values()];
}
function playAll(states, steps, at) {
  steps.forEach((step, i) => {
    const where = `${at}${i + 1} (${step.do})`;
    if (step.do !== "repeat") { states = play(states, step, where); return; }
    if (step.times !== "any") { for (let k = 0; k < step.times; k++) states = playAll(states, step.steps, `${where}, step `); return; }
    // As often as the friend likes: go on until no new situation turns up. Then every number of times is covered.
    const all = new Map(); let fresh = states;
    for (const s of states) merge(all, s);
    while (fresh.length) fresh = playAll(fresh, step.steps, `${where}, step `).filter((s) => merge(all, s));
    states = [...all.values()];
  });
  return states;
}

export function prove(recipe) {
  const report = { name: recipe.name, works: false, problems: [], tips: [], situations: 0, endless: JSON.stringify(recipe.steps).includes('"times":"any"') };
  let ends;
  try { ends = playAll([{ ...start(recipe), path: [], ways: 1 }], recipe.steps, "Step "); } catch (e) { if (!(e instanceof TrickError)) throw e; report.problems.push(e.told ? e.message : `${e.message[0].toUpperCase()}${e.message.slice(1)}.`); return report; }
  const r = recipe.reveal, bad = [], places = new Map();
  report.situations = ends.length; report.ways = ends.reduce((a, s) => a + s.ways, 0);
  for (const s of ends) {
    const found = Object.entries(s.piles).flatMap(([name, p]) => p.map((c, i) => ({ name, i, c, of: p.length }))).find(({ c }) => (r.card === "theirs" ? theirs(c) : c >> 1 === r.known + 2 || (theirs(c) && s.marked === r.known + 2)));
    const spot = found ? `${ord(found.i + 1)} from the top of "${found.name}"` : "not on the table";
    places.set(spot, (places.get(spot) ?? 0) + s.ways);
    let ok = false, why;
    try {
      const pile = s.piles[r.pile];
      if (!pile) throw new TrickError(`there is no pile called "${r.pile}" at the end (there is: ${laid(s).join(", ")})`);
      if (r.at === "odd") {
        const ups = pile.filter((c) => c & 1), downs = pile.filter((c) => !(c & 1)), odd = ups.length === 1 ? ups : downs.length === 1 ? downs : [];
        ok = pile.length > 2 && odd.length === 1 && found?.c === odd[0] && found.name === r.pile;
        why = odd.length === 1 ? "another card is the one facing the other way" : `${ups.length} cards face up and ${downs.length} face down, so no single card stands out`;
      } else {
        const n = fromTop(r, s, pile); ok = found?.name === r.pile && found.i === n - 1; why = found?.name === r.pile ? `the card is ${spot}, not ${ord(n)}` : `the card is ${spot}, not in "${r.pile}"`;
      }
    } catch (e) { if (!(e instanceof TrickError)) throw e; why = e.message; }
    if (!ok) bad.push({ s, why });
  }
  if (!bad.length) report.works = true;
  else {
    const lost = bad.reduce((a, b) => a + b.s.ways, 0), { s, why } = bad.reduce((a, b) => (b.s.path.length < a.s.path.length ? b : a));
    report.failed = lost;
    report.problems.push(report.endless ? `The ending is wrong in ${bad.length} of the ${ends.length} situations the cards can end up in.` : `The ending is wrong in ${lost} of ${report.ways} ways it can go.`);
    report.problems.push(`Example: ${s.path.length ? `your friend ${s.path.join(", then ")}. Then ` : ""}${why}.`);
    if (r.at !== "odd" && places.size === 1) report.problems.push(`The card always ends up in one place: ${[...places.keys()][0]}. Reveal that one instead.`);
    else if (r.at !== "odd" && places.size <= 6) report.problems.push(`Where the card ends up: ${[...places].map(([k, v]) => (report.endless ? k : `${k} (${v} ${v === 1 ? "way" : "ways"})`)).join("; ")}.`);
    else if (r.at !== "odd") report.problems.push(`The card can end up in ${places.size} different places, so nothing brings it to a known spot.`);
  }
  const flat = (list) => list.flatMap((x) => (x.do === "repeat" ? flat(x.steps) : [x])), steps = flat(recipe.steps);
  if (report.works) {
    if (!steps.some((x) => ["cut", "number", "point", "deal", "down_under"].includes(x.do) || (x.do === "stack" && x.piles.includes?.("theirs")))) report.tips.push("It works, but your friend hardly does anything. Let them cut, pick a pile or think of a number.");
    if (r.card === "theirs" && steps.filter((x) => x.do !== "remember").length < 2) report.tips.push("It works, but it is easy to see through. Mix the cards more between the choice and the ending.");
  }
  return report;
}

export function inWords(p) {
  if (!p.works) return "";
  if (p.endless) return `Proven. The cards can end up in ${plural(p.situations, "situation")}, however often your friend repeats it, and the ending is right in all of them.`;
  return p.ways === 1 ? "Proven. It can only go one way, and the ending is right." : `Proven. There are ${p.ways.toLocaleString("en")} ways it can go, and the ending is right in all of them.`;
}
