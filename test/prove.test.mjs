import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { parseRecipe } from "../src/core/recipe.js";
import { prove } from "../src/core/prove.js";
import { play } from "./player.mjs";

const dir = new URL("../examples/", import.meta.url), names = fs.readdirSync(dir).map((f) => f.replace(".json", ""));
const load = (n) => JSON.parse(fs.readFileSync(new URL(`${n}.json`, dir), "utf8"));
const trick = (cards, steps, reveal, more = {}) => prove(parseRecipe({ cards, steps, reveal, ...more }));
const R = { do: "remember" }, D = { do: "deal", into: 3, show: true }, S = { do: "stack", piles: ["other", "theirs", "other"] };

for (const n of names) test(`${n} is proven, and works for a second player with a real deck`, () => {
  const r = parseRecipe(load(n)), p = prove(r);
  assert.deepEqual([p.works, p.problems, p.tips], [true, [], []]);
  for (let seed = 1; seed <= 300; seed++) assert.equal(play(r, seed), true, `seed ${seed}`);
});
test("one deal too few fails, with numbers that add up", () => {
  const p = trick(21, [R, D, S, D, S], { at: 11 });
  assert.equal(p.works, false); assert.equal(p.failed, 12); assert.equal(p.ways, 21);
  assert.match(p.problems.join("\n"), /wrong in 12 of 21 ways[^]*10th from the top of "deck" \(6 ways\)/);
});
test("says where the card really is when it is always the same place", () => {
  assert.match(trick(21, [R, D, S, D, S, D, S], { at: 10 }).problems.join("\n"), /always ends up in one place: 11th/);
});
test("a free cut loses the card, and repeating it for ever still ends", () => {
  assert.equal(trick(12, [{ do: "remember", at: "top" }, { do: "cut" }], { at: 1 }).works, false);
  assert.equal(trick(12, [{ do: "remember", at: "top" }, { do: "repeat", times: "any", steps: [{ do: "cut" }] }], { at: 1 }).situations, 12);
});
test("a number nobody told changes nothing when it is counted away again", () => {
  const steps = (n) => [{ do: "number", name: "n", from: 1, to: 10 }, { do: "remember", at: "n" }, { do: "count", cards: n, to: "h" }, { do: "stack", piles: ["h", "deck"] }, { do: "move", cards: "n", from: "bottom" }];
  assert.equal(trick(24, steps(14), { at: 15 }).works, true);
  assert.equal(trick(24, steps(9), { at: 10 }).works, false); // 10 is more than 9
});
test("down-under finds the top card only with 2, 4, 8, 16 or 32 cards", () => {
  const ok = Array.from({ length: 30 }, (_, i) => i + 3).filter((n) => trick(n, [{ do: "remember", at: "top" }, { do: "down_under", first: "under" }], { at: 1 }).works);
  assert.deepEqual(ok, [4, 8, 16, 32]);
});
test("a step that can't be done is explained, with the choice that leads there", () => {
  assert.match(trick(10, [R, { do: "number", from: 1, to: 20 }, { do: "count", cards: "n", to: "x" }], { at: 1 }).problems[0], /Step 3 \(count\): it needs 11 cards[^]*thinks of 11/);
  assert.match(trick(10, [R, { do: "cut", pile: "moon" }], { at: 1 }).problems[0], /no pile called "moon"/);
  assert.match(trick(10, [R], { pile: "moon", at: 1 }).problems.join(), /no pile called "moon" at the end/);
});
test("a prediction still counts when the friend remembers that very card", () => {
  assert.equal(trick(5, [R], { at: 2, card: "QH" }, { setup: [{ at: 2, card: "QH" }] }).works, true);
});
test("too many possibilities are refused instead of hanging", () => {
  const t = Date.now(), p = trick(52, [R, ...Array(8).fill([{ do: "cut" }, { do: "turn", cards: 7 }]).flat()], { at: 1 });
  assert.match(p.problems[0], /too many different ways/); assert.ok(Date.now() - t < 20000);
});
test("ten piles stacked in any order are refused at once", () => {
  const t = Date.now(), p = trick(10, [R, { do: "deal", into: 10 }, { do: "stack", piles: "any" }], { at: 1 });
  assert.match(p.problems[0], /Step 3 \(stack\): there are 10 piles[^]*at most 6/); assert.ok(Date.now() - t < 1000);
  assert.equal(trick(12, [R, { do: "deal", into: 6 }, { do: "stack", piles: "any" }], { at: 1 }).works, false);
});
test("the prover and the second player agree on random tricks", () => {
  let seed = 7; const rnd = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const pick = [() => ({ do: "cut" }), () => ({ do: "move", cards: 1 + rnd(5), from: rnd(2) ? "bottom" : "top" }), () => ({ do: "turn", cards: 1 + rnd(4) }), () => ({ do: "repeat", times: rnd(2) ? "any" : 2, steps: [{ do: "turn", cards: 2 }, { do: "cut" }] }),
    () => [{ do: "deal", into: 2, show: !!rnd(2) }, rnd(2) ? { do: "stack", piles: rnd(2) ? ["theirs", "other"] : ["other", "theirs"] } : { do: "stack", piles: "any" }], () => [{ do: "count", cards: 1 + rnd(5), to: "h" }, { do: "stack", piles: rnd(2) ? ["h", "deck"] : ["deck", "h"] }], () => [{ do: "lift", cards: 1 + rnd(5), to: "h" }, { do: "stack", piles: ["deck", "h"] }]];
  let proven = 0;
  for (let k = 0; k < 250; k++) {
    const first = rnd(4) ? { do: "remember", at: 1 + rnd(8) } : R, steps = [first, ...Array.from({ length: 1 + rnd(4) }, () => pick[rnd(pick.length)]()).flat()];
    for (const at of [1, 2, 3, 4, 5, 6, 7, 8, "odd"]) {
      const recipe = parseRecipe({ cards: 8, steps, reveal: { at } }), p = prove(recipe), wins = Array.from({ length: 150 }, (_, i) => play(recipe, i + 1)).filter(Boolean).length;
      if (p.works) { proven++; assert.equal(wins, 150, JSON.stringify(recipe)); }
      else if (!p.endless && p.failed / p.ways > 0.1) assert.ok(wins < 150, JSON.stringify(recipe));
    }
  }
  assert.ok(proven >= 40, `only ${proven} proven`);
});
