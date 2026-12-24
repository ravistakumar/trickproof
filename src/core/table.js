// The rules of the table: what each step does to the piles. The prover and the page both use this,
// so what you watch is exactly what was checked.
// A card is a number: its identity times 2, plus 1 if it lies face up. A pile lists its cards from the top down.
export class TrickError extends Error {}
const up = (c) => c ^ 1, flip = (list) => list.map(up).reverse();
export const ord = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : { 1: "st", 2: "nd", 3: "rd" }[n % 10] ?? "th"}`;
export const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// "n", "10", "letters of ABRACADABRA", "digits of n", and sums such as "20 - n".
export function terms(expr) {
  const out = [];
  for (const m of String(expr).matchAll(/([+-]?)\s*([^+-]+)/g)) {
    const t = m[2].trim(), sign = m[1] === "-" ? -1 : 1; let k;
    if (/^\d{1,3}$/.test(t)) out.push({ sign, value: Number(t) });
    else if ((k = t.match(/^letters of (.+)$/i))) out.push({ sign, value: (k[1].match(/\p{L}/gu) ?? []).length });
    else if ((k = t.match(/^digits of ([a-z]\w*)$/i))) out.push({ sign, name: k[1], digits: true });
    else if (/^[a-z]\w*$/i.test(t)) out.push({ sign, name: t });
    else return null;
  }
  return out.length ? out : null;
}
export function amount(expr, vars) {
  let sum = 0;
  for (const t of terms(expr)) {
    const v = t.name ? vars[t.name] : t.value;
    if (v === undefined) throw new TrickError(`it uses the number "${t.name}", which nobody has thought of yet`);
    sum += t.sign * (t.digits ? [...String(v)].reduce((a, d) => a + Number(d), 0) : v);
  }
  return sum;
}
const WORDS = ["any", "all", "top", "bottom", "odd"]; // these are places, not numbers somebody thought of
export const secrets = (expr) => (terms(expr) ?? []).filter((t) => t.name && !WORDS.includes(t.name)).map((t) => t.name);

function pileOf(s, name) {
  const p = s.piles[name];
  if (!p?.length) throw new TrickError(`there is no pile called "${name}" on the table (there is: ${Object.keys(s.piles).filter((k) => s.piles[k].length).join(", ")})`);
  return p;
}
function many(s, step, pile, most = pile.length) {
  const n = amount(step.cards, s.vars);
  if (n < 0 || n > most) throw new TrickError(`it needs ${plural(n, "card")} from "${step.pile}", which has ${pile.length}`);
  return n;
}
export const fromTop = (where, s, pile) => {
  const n = where.at === "top" ? 1 : where.at === "bottom" ? pile.length : where.from === "bottom" ? pile.length + 1 - amount(where.at, s.vars) : amount(where.at, s.vars);
  if (n < 1 || n > pile.length) throw new TrickError(`there is no ${ord(n)} card in "${where.pile}", which has ${plural(pile.length, "card")}`);
  return n;
};
const orders = (list) => (list.length < 2 ? [list] : list.flatMap((x, i) => orders([...list.slice(0, i), ...list.slice(i + 1)]).map((r) => [x, ...r])));

// What the friend can choose at this step. Null means there is nothing to choose.
// "has" tells which pile holds the friend's card. Only the prover knows that; the page has to ask.
export function choices(s, step, has) {
  if (step.do === "number") return Array.from({ length: step.to - step.from + 1 }, (_, i) => step.from + i);
  if (step.do === "remember" && step.at === "any") return pileOf(s, step.pile).map((_, i) => i);
  if (step.do === "cut") return pileOf(s, step.pile).map((_, i) => i);
  if (step.do === "point") return step.piles.map((p) => (pileOf(s, p), p));
  if (step.do === "stack" && step.piles === "any") {
    if (laid(s).length > 6) throw new TrickError(`there are ${laid(s).length} piles, which can be stacked in too many different orders to play them all. Use at most 6 piles`);
    return orders(laid(s));
  }
  if (step.do === "stack" && step.piles.includes("theirs")) {
    const named = step.piles.filter((p) => !["theirs", "other"].includes(p)), free = laid(s).filter((p) => !named.includes(p));
    if (free.length !== step.piles.length - named.length) throw new TrickError(`it gathers ${step.piles.length} piles, but ${laid(s).length} are on the table (${laid(s).join(", ")})`);
    if (has) { const p = free.filter((x) => s.piles[x].some(has)); if (!p.length) throw new TrickError(`"theirs" means the pile with the friend's card, but it is in none of these piles: ${free.join(", ")}`); return p; }
    return free;
  }
  return null;
}
export const laid = (s) => Object.keys(s.piles).filter((k) => s.piles[k].length && k !== "out");

// Does one step and returns the new table. Never changes the old one.
export function apply(s, step, choice) {
  const piles = { ...s.piles }, next = { ...s, piles };
  const put = (name, cards) => { if (cards.length) piles[name] = cards; else delete piles[name]; };
  switch (step.do) {
    case "number": next.vars = { ...s.vars, [step.name]: choice }; return next;
    case "remember": { const p = pileOf(s, step.pile), i = step.at === "any" ? choice : fromTop(step, s, p) - 1; next.spot = [step.pile, i]; return next; }
    case "cut": { const p = pileOf(s, step.pile); put(step.pile, [...p.slice(choice), ...p.slice(0, choice)]); return next; }
    case "move": { const p = pileOf(s, step.pile), n = many(s, step, p), k = step.from === "bottom" ? p.length - n : n; put(step.pile, [...p.slice(k), ...p.slice(0, k)]); return next; }
    case "turn": { const p = pileOf(s, step.pile), n = step.cards === "all" ? p.length : many(s, step, p); put(step.pile, [...flip(p.slice(0, n)), ...p.slice(n)]); return next; }
    case "deal": {
      const p = pileOf(s, step.pile), made = Array.from({ length: step.into }, () => []);
      if (p.length < step.into) throw new TrickError(`it deals ${plural(p.length, "card")} into ${step.into} piles`);
      delete piles[step.pile];
      p.forEach((c, i) => { const m = made[i % step.into]; if (step.show) m.push(c); else m.unshift(c); });
      made.forEach((m, i) => { const name = String(i + 1); if (piles[name]) throw new TrickError(`there already is a pile "${name}"`); put(name, m); }); return next;
    }
    case "count": case "lift": {
      const p = pileOf(s, step.pile), n = many(s, step, p), taken = p.slice(0, n);
      if (step.to === step.pile) throw new TrickError(`it puts cards from "${step.pile}" back on the same pile. Give "to" another name`);
      put(step.pile, p.slice(n)); put(step.to, [...(step.do === "count" ? taken.reverse() : taken), ...(piles[step.to] ?? [])]); return next;
    }
    case "down_under": {
      let p = [...pileOf(s, step.pile)], down = step.first === "down"; const out = [...(piles.out ?? [])];
      if (p.length < step.left) throw new TrickError(`"${step.pile}" has only ${plural(p.length, "card")}`);
      while (p.length > step.left) { const c = p.shift(); if (down) out.unshift(c); else p.push(c); down = !down; }
      put(step.pile, p); put("out", out); return next;
    }
    case "point": { const p = piles[choice]; delete piles[choice]; if (piles.picked) throw new TrickError('there already is a pile "picked"'); put("picked", p); return next; }
    case "stack": {
      let order = step.piles === "any" ? choice : step.piles;
      if (order.includes("theirs")) {
        const named = order.filter((p) => !["theirs", "other"].includes(p)), rest = laid(s).filter((p) => !named.includes(p) && p !== choice);
        order = order.map((p) => (p === "theirs" ? choice : p === "other" ? rest.shift() : p));
      }
      if (new Set(order).size < order.length) throw new TrickError("it uses the same pile twice");
      const all = order.flatMap((p) => pileOf(s, p));
      for (const p of order) delete piles[p];
      if (piles[step.to]) throw new TrickError(`there already is a pile "${step.to}" that isn't in the list`);
      put(step.to, all); return next;
    }
  }
  throw new TrickError(`it has an unknown action "${step.do}"`);
}
