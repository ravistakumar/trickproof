import test from "node:test";
import assert from "node:assert/strict";
import { parseRecipe, RecipeError, ACTIONS } from "../src/core/recipe.js";
import { chatPrompt, changePrompt, fixPrompt, GUIDE, EXAMPLE } from "../src/core/prompt.js";
import { amount } from "../src/core/table.js";
import { asText } from "../src/core/script.js";

const base = { cards: 9, steps: [{ do: "remember" }], reveal: { at: 1 } }, problems = (r) => { try { parseRecipe(r); return ""; } catch (e) { assert.ok(e instanceof RecipeError, e.stack); return e.problems.join("\n"); } };

test("reads a chatbot's whole answer, with talk, fences, curly quotes and trailing commas", () => {
  for (const t of [`Sure!\n\`\`\`json\n${EXAMPLE}\n\`\`\`\nHave fun {really}!`, `Here: ${EXAMPLE} Enjoy`, EXAMPLE.replace(/"/g, (_, i) => (i % 2 ? "\u201c" : "\u201d")), EXAMPLE.replace(/\n\}$/, ",\n}")]) assert.equal(parseRecipe(t).name, "The three liars");
});
test("a cut-off answer and a plain text are told apart", () => {
  assert.match(problems(EXAMPLE.slice(0, 300)), /cut off/); assert.match(problems("I can't do that"), /no card trick/);
});
test("amounts: numbers, letters, digits and sums", () => {
  assert.deepEqual(["7", "letters of ABRACADABRA", "digits of n", "20 - n", "n + 2", "letters of NO WAY - 1"].map((e) => amount(e, { n: 14 })), [7, 11, 5, 6, 16, 4]);
});
test("each mistake gets its own clear message", () => {
  const steps = (...s) => ({ ...base, steps: [...base.steps, ...s] });
  for (const [r, m] of [
    [{ ...base, cards: 60 }, /3 to 52/], [steps({ do: "shuffle" }), /"shuffle", which doesn't exist/], [steps({ do: "constructor" }), /doesn't exist/], [steps({ do: "count", cards: "n", to: "x" }), /no earlier "number" step/],
    [steps({ do: "count", cards: 3 }), /name of a pile/], [steps({ do: "repeat", times: "any", steps: [{ do: "remember" }] }), /can't be inside a repeat/], [steps({ do: "repeat", times: 50, steps: [{ do: "cut" }] }), /2 to 10/],
    [{ ...base, steps: [{ do: "cut" }] }, /Nobody remembers/], [{ ...base, reveal: { card: "QH", at: 1 } }, /doesn't put that card/], [{ ...base, reveal: undefined }, /needs "reveal"/],
    [{ ...base, steps: [{ do: "number" }, { do: "remember", at: "n" }], reveal: { at: "n" } }, /only your friend knows/], [{ ...base, setup: [{ at: 1, card: "QH" }, { at: 2, card: "QH" }] }, /twice/], [steps(...Array(60).fill({ do: "cut" })), /too many steps/],
  ]) assert.match(problems(r), m);
});
test("strange input never crashes", () => {
  for (const x of [null, 5, [], "", "{}", { steps: [null, 5, "cut", {}], reveal: 5 }, { steps: [{ do: "stack", piles: {} }], reveal: { at: {} } }, { ...base, setup: [null], look: 5 }, { ...base, steps: [{ do: "remember", at: { a: 1 } }] }]) problems(x);
});
test("the guide explains every action, and the prompts carry what they should", () => {
  for (const a of ACTIONS) assert.ok(GUIDE.includes(`"${a}"`), a);
  assert.match(chatPrompt("a trick about owls"), /owls/); assert.match(changePrompt("", parseRecipe(EXAMPLE)), /three liars/); assert.match(fixPrompt(["It fails"], "{broken"), /It fails[^]*\{broken/);
});
test("the secret script says who does what", () => {
  const t = asText(parseRecipe({ cards: 24, steps: [{ do: "number", name: "n" }, { do: "remember", at: "n" }, { do: "move", cards: 1 }, { do: "move", cards: "n", from: "bottom" }], reveal: { at: 2 } }));
  assert.match(t, /1\. FRIEND: Your friend thinks/); assert.match(t, /3\. YOU: Move 1 card from the top/); assert.match(t, /4\. FRIEND: Your friend moves as many cards as their secret number from the bottom[^]*look away/); assert.doesNotMatch(t, /undefined|\[object/);
});
