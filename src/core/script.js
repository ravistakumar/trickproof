// Writes the secret script: what to do with real cards, step by step, in plain words.
import { secrets, terms, ord, plural } from "./table.js";
import { cardName } from "./recipe.js";

const deckWord = (p) => (p === "deck" ? "the pack" : /^\d+$/.test(p) ? `pile ${p}` : `the "${p}" pile`);
export function howMany(expr) {
  if (typeof expr === "number") return plural(expr, "card");
  const t = terms(expr);
  if (t.length === 1 && t[0].digits) return "as many cards as the digits of that number add up to (for 15 that is 1 + 5, so 6)";
  const m = String(expr).match(/^letters of (.+)$/i); if (t.length === 1 && m) return `one card for each letter of ${m[1]} (${t[0].value})`;
  if (t.length === 1 && t[0].name) return "as many cards as their secret number";
  if (t.every((x) => !x.name)) return plural(t.reduce((a, x) => a + x.sign * x.value, 0), "card");
  return `${expr} cards`;
}
const place = (at, from) => (at === "top" ? "the top card" : at === "bottom" ? "the bottom card" : typeof at === "number" ? `the ${ord(at)} card from the ${from ?? "top"}` : `the card at that number, counted from the ${from ?? "top"}`);
const list = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`);

// who: "friend" does it, or "you" do. A step that uses the friend's secret number is always done by the friend, with your back turned.
export function explain(step, i = 0, all = [step]) {
  const before = all[i - 1], after = all[i + 1], asks = (s) => s?.do === "stack" && s.piles.includes("theirs");
  const p = deckWord(step.pile), hidden = [step.cards, step.at].some((e) => e !== undefined && secrets(e).length), who = hidden || ["remember", "number", "cut", "point"].includes(step.do) || step.piles === "any" ? "friend" : "you", turned = hidden ? " You look away." : "";
  const what = {
    remember: () => (step.at === "any" ? `Spread ${p} so your friend sees the faces. They remember any card and leave it where it is.` : hidden ? `Your friend holds ${p} face down and pushes the cards over one by one from the ${step.from ?? "top"}, without changing their order. They peek at ${place(step.at, step.from).replace(/, counted.*/, "")}, remember it and close ${p} again. No dealing onto the table, because that turns the order around.${turned}` : `Your friend looks at ${place(step.at, step.from)} of ${p}, remembers it and leaves it there.`),
    number: () => `Your friend thinks of a number from ${step.from} to ${step.to} and keeps it secret.`,
    cut: () => `Your friend cuts ${p}: lift some cards off the top and put the rest on them. They can do it as often as they like.`,
    deal: () => `Deal ${p} into ${step.into} piles, one card at a time from left to right, ${step.show ? `face up, so your friend can see them. ${asks(after) ? "Leave the piles face up" : "Then turn each pile face down"}` : "without turning them over"}.`,
    count: () => `${hidden ? "Your friend counts" : "Count"} ${howMany(step.cards)} from the top of ${p}, one at a time, onto the "${step.to}" pile. This turns their order around, and it matters.${turned}`,
    lift: () => `${hidden ? "Your friend lifts" : "Lift"} ${howMany(step.cards)} off ${p} together, without changing their order, and ${hidden ? "puts" : "put"} them on top of the "${step.to}" pile.${turned}`,
    move: () => `${hidden ? "Your friend moves" : "Move"} ${howMany(step.cards)} from the ${step.from ?? "top"} of ${p} to the ${step.from === "bottom" ? "top" : "bottom"}${step.cards === 1 ? ", without turning it over" : ", one at a time, without turning them over"}.${turned}`,
    turn: () => (step.cards === "all" ? `Turn ${p} over as one block.` : step.cards === 1 ? `Turn over the top card of ${p} and leave it on top.` : `${hidden ? "Your friend takes" : "Take"} ${howMany(step.cards)} off the top of ${p} together, ${hidden ? "turns" : "turn"} them over like one card and ${hidden ? "puts" : "put"} them back on top.${turned}`),
    stack: () => (step.piles === "any" ? "Your friend puts all the piles on top of each other, in any order." : step.piles.includes("theirs") ? `Ask which pile their card is in. ${before?.show ? "Then turn each pile face down as one block, and put the piles together" : "Put the piles together"} so that theirs is ${step.piles.indexOf("theirs") === 0 ? "on top" : step.piles.indexOf("theirs") === step.piles.length - 1 ? "at the bottom" : step.piles.length === 3 ? "in the middle" : `number ${step.piles.indexOf("theirs") + 1} from the top`}.` : `Put the piles together, from top to bottom: ${list(step.piles.map(deckWord))}.`),
    point: () => `Your friend points at one of ${list(step.piles.map(deckWord))}. That pile is now "picked".`,
    down_under: () => `Hold ${p} face down. ${step.first === "down" ? "Deal the top card onto the table, move the next one to the bottom of the cards in your hand" : "Move the top card to the bottom of the cards in your hand, deal the next one onto the table"}, and so on, until ${step.left === 1 ? "one card is" : `${step.left} cards are`} left in your hand.`,
    repeat: () => (step.times === "any" ? "Do this as often as your friend likes:" : `Do this ${step.times} times:`),
  }[step.do]();
  return { who, what, say: step.say ?? "", steps: step.steps?.map((s, k, l) => explain(s, k, l)) };
}
export function script(recipe) {
  const r = recipe.reveal, whose = r.card === "theirs" ? "It is your friend's card." : `It is the ${cardName(r.card)}, as you predicted.`;
  return {
    prepare: recipe.setup.length
      ? `${r.card === "theirs" ? "" : `Write "${cardName(r.card)}" on a piece of paper and put it where everyone can see it. `}Take ${recipe.cards === 52 ? "a full deck of 52 cards" : `${recipe.cards} cards, with ${list(recipe.setup.map((s) => `the ${cardName(s.card)}`))} among them`}. Shuffle them, turn them face down, and then secretly put ${list(recipe.setup.map((s) => `the ${cardName(s.card)} ${ord(s.at)} from the top`))}. Nobody may shuffle after that.`
      : `Take ${recipe.cards === 52 ? "a full deck of 52 cards" : `any ${recipe.cards} cards`}, face down. Shuffle them, or let your friend do it.`,
    intro: recipe.intro ?? "", steps: recipe.steps.map((s, k, l) => explain(s, k, l)),
    reveal: { what: r.at === "odd" ? `Spread ${deckWord(r.pile)}. One card faces the other way. If it is face down, turn it over. ${whose}` : `Turn over ${place(r.at, r.from)}${r.pile === "deck" ? "" : ` of ${deckWord(r.pile)}`}. ${whose}`, say: r.say ?? "" },
  };
}

export function asText(recipe) {
  const x = script(recipe), line = (s, n) => `${n} ${s.who === "friend" ? "FRIEND" : "YOU"}: ${s.what}${s.say ? `\n   Say: ${s.say}` : ""}${s.steps ? `\n${s.steps.map((k, i) => line(k, `   ${n}${i + 1}.`)).join("\n")}` : ""}`;
  return [`BEFORE YOU START: ${x.prepare}`, ...(x.intro ? [`   Say: ${x.intro}`] : []), ...x.steps.map((s, i) => line(s, `${i + 1}.`)), `THE ENDING: ${x.reveal.what}`, ...(x.reveal.say ? [`   Say: ${x.reveal.say}`] : [])].join("\n");
}
