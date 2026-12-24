// A second, separate way to play a trick: a real shuffled deck, random choices, and card arrays that are
// really dealt one by one. It shares no code with the prover, so the two can check each other.
export function play(recipe, seed) {
  let x = seed * 7919 + 17; const rnd = (n) => { x = (x * 48271) % 2147483647; return Math.floor((x / 2147483647) * n); };
  const names = "A 2 3 4 5 6 7 8 9 10 J Q K".split(" ").flatMap((r) => [..."SHDC"].map((s) => r + s)), used = recipe.setup.map((s) => s.card);
  const pool = names.filter((c) => !used.includes(c)); for (let i = pool.length - 1; i > 0; i--) { const j = rnd(i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const T = { deck: [] }; for (let i = 1; i <= recipe.cards; i++) T.deck.push({ card: recipe.setup.find((s) => s.at === i)?.card ?? pool.pop(), up: false });
  const num = {}; let mine = null;
  const val = (e) => { if (typeof e === "number") return e; let t = String(e).replace(/letters of ([^+-]+)/gi, (_, w) => w.replace(/[^\p{L}]/gu, "").length); for (const k in num) t = t.replace(new RegExp(`digits of ${k}\\b`, "g"), [...`${num[k]}`].reduce((a, d) => a + +d, 0)).replace(new RegExp(`\\b${k}\\b`, "g"), num[k]); return t.split(/(?=[+-])/).reduce((a, p) => a + Number(p.replace(/\s/g, "")), 0); };
  const clean = () => { for (const k in T) if (!T[k].length) delete T[k]; };
  const run = (steps) => { for (const s of steps) {
    const p = T[s.pile];
    if (s.do === "repeat") { const n = s.times === "any" ? 1 + rnd(9) : s.times; for (let i = 0; i < n; i++) run(s.steps); }
    if (s.do === "number") num[s.name] = s.from + rnd(s.to - s.from + 1);
    if (s.do === "remember") mine = p[s.at === "any" ? rnd(p.length) : s.at === "top" ? 0 : s.at === "bottom" ? p.length - 1 : s.from === "bottom" ? p.length - val(s.at) : val(s.at) - 1].card;
    if (s.do === "cut") for (let n = rnd(p.length); n > 0; n--) p.push(p.shift());
    if (s.do === "move") for (let n = val(s.cards); n > 0; n--) s.from === "bottom" ? p.unshift(p.pop()) : p.push(p.shift());
    if (s.do === "turn") { const n = s.cards === "all" ? p.length : val(s.cards), block = p.splice(0, n); for (const c of block) { c.up = !c.up; p.unshift(c); } }
    if (s.do === "count") for (let n = val(s.cards); n > 0; n--) (T[s.to] ??= []).unshift(p.shift());
    if (s.do === "lift") T[s.to] = [...p.splice(0, val(s.cards)), ...(T[s.to] ?? [])];
    if (s.do === "deal") { delete T[s.pile]; for (let i = 0; p.length; i++) { const to = (T[(i % s.into) + 1] ??= []); s.show ? to.push(p.shift()) : to.unshift(p.shift()); } }
    if (s.do === "point") { const k = s.piles[rnd(s.piles.length)]; T.picked = T[k]; delete T[k]; }
    if (s.do === "down_under") for (let down = s.first === "down"; p.length > s.left; down = !down) down ? (T.out ??= []).unshift(p.shift()) : p.push(p.shift());
    if (s.do === "stack") {
      const left = Object.keys(T).filter((k) => k !== "out"); let order = s.piles;
      if (order === "any") { order = []; while (left.length) order.push(...left.splice(rnd(left.length), 1)); }
      else if (order.includes("theirs")) { const free = left.filter((k) => !order.includes(k)), t = free.find((k) => T[k].some((c) => c.card === mine)), o = free.filter((k) => k !== t); order = order.map((k) => (k === "theirs" ? t : k === "other" ? o.shift() : k)); }
      const all = order.flatMap((k) => T[k]); for (const k of order) delete T[k]; T[s.to] = all;
    }
    clean();
  } };
  run(recipe.steps);
  const r = recipe.reveal, p = T[r.pile] ?? [], want = r.card === "theirs" ? mine : r.card;
  if (r.at === "odd") { const ups = p.filter((c) => c.up), downs = p.filter((c) => !c.up), odd = ups.length === 1 ? ups : downs.length === 1 ? downs : []; return p.length > 2 && odd[0]?.card === want; }
  return p[r.at === "top" ? 0 : r.at === "bottom" ? p.length - 1 : r.from === "bottom" ? p.length - val(r.at) : val(r.at) - 1]?.card === want;
}
