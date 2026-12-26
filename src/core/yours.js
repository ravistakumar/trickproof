// A trick for one person: their name does the magic, and your words are on the back of their card at the end.
import { parseRecipe } from "./recipe.js";

export const MOST = { to: 24, by: 20, note: 90 };
export const TABLES = { green: ["#23433d", "#c8553d"], night: ["#1d3557", "#e76f51"], wine: ["#4a1626", "#3d5a80"], plum: ["#38204f", "#e09f3e"], sea: ["#12525e", "#d1495b"], coal: ["#26262b", "#c0392b"] };
export const SIGNS = ["🎈", "❤️", "🌟", "🐐", "🎂", "👁️", "🍀", "🦊"];
const magic = (s) => String(s).normalize("NFC").toUpperCase().normalize("NFC").replace(/[^\p{L}\p{M}]+/gu, " ").trim(), count = (s) => (s.match(/\p{L}/gu) ?? []).length;
const spelled = (s) => s.match(/\p{L}\p{M}*/gu).join(", ");
// The word that gets spelled out: the whole name, or the first word of a long one.
export function word(to, least = 3, most = 12) { const w = magic(to), first = w.split(" ")[0]; for (const x of [w, first]) if (count(x) >= least && count(x) <= most) return x; return ""; }

export const TRICKS = {
  name: { icon: "🔤", name: "Their name", make(to) {
    // Dealing one under and one down leaves a place that depends only on how many cards there are. So the pack is made to fit the name.
    const w = word(to) || "ABRACADABRA", n = count(w), named = w !== "ABRACADABRA";
    return { cards: 16 + Math.floor(n / 2), intro: named ? `${to}, your name is a magic word. I'll show you.` : `${to ? `${to}, there` : "There"} is one word that finds any card. I'll show you.`, steps: [
      { do: "cut", say: "Cut the cards as often as you like." }, { do: "remember", at: "top", say: "Look at the card on top. It's yours now. Don't tell me." },
      { do: "count", cards: `letters of ${w}`, to: "word", say: `One card for every letter: ${spelled(w)}.` }, { do: "stack", piles: ["word", "deck"], say: "Back on top. Now your card is lost in there." },
      { do: "down_under", first: n % 2 ? "under" : "down", left: 1, say: "One stays, one goes away. One stays, one goes away." }],
    reveal: { at: "top", say: named ? "Only one card came when I called your name. Is it yours?" : "One card stayed for you. Is it yours?" } }; } },
  number: { icon: "🔢", name: "Their number", make(to) {
    const w = word(`Happy ${to}`, 10, 22) || word(`Abracadabra ${to}`, 10, 24) || "ABRACADABRA", n = count(w);
    return { cards: n + 9, intro: `${to ? `${to}, think` : "Think"} of a number. I will never ask what it is. Not even at the end.`, steps: [
      { do: "number", name: "n", from: 1, to: 10, say: "Think of a number from 1 to 10. Don't even smile." }, { do: "remember", at: "n", say: "I look away. Find the card at your number, and remember it." },
      { do: "count", cards: `letters of ${w}`, to: "word", say: `One card for every letter: ${spelled(w)}.` }, { do: "stack", piles: ["word", "deck"], say: "Back on top they go." },
      { do: "move", cards: "n", from: "bottom", say: "Now move your number of cards from the bottom to the top. I'm still not looking." }],
    reveal: { at: n + 1, say: "You never told me your number. Your card told me. Is this it?" } }; } },
  mind: { icon: "🧠", name: "Read a mind", make(to) {
    return { cards: 21, intro: `${to ? `${to}, I` : "I"} can read your mind. It takes about a minute.`, steps: [
      { do: "remember", at: "any", say: "Pick a card with your eyes. Don't touch it, don't tell me." },
      { do: "repeat", times: 3, steps: [{ do: "deal", into: 3, show: true, say: "Watch where your card goes." }, { do: "stack", piles: ["other", "theirs", "other"], say: "Which pile is it in? Only point. Your face does the rest." }] }],
    reveal: { at: 11, say: `You think very loudly${to ? `, ${to}` : ""}. Is this your card?` } }; } },
  goat: { icon: "🐐", name: "Stubborn one", make(to) {
    return { cards: 4, intro: `Four cards. One of them is as stubborn as ${to || "a goat"}.`, steps: [
      { do: "remember", at: "bottom", say: "Peek at the bottom card. That one is yours. Remember it." }, { do: "move", cards: 1, say: "One card goes to the bottom, so yours isn't at the edge." }, { do: "turn", cards: 1, say: "This one gets turned over. Now they are already in a mess." },
      { do: "repeat", times: "any", steps: [{ do: "cut", say: "Cut them. Anywhere." }, { do: "turn", cards: 2, say: "And I turn the top two over together. More? Go on, ruin it." }] },
      { do: "turn", cards: 1, say: "I'll turn one over." }, { do: "move", cards: 1, say: "That one goes under." }, { do: "move", cards: 1, say: "And another one under." }, { do: "turn", cards: 1, say: "One last flip. All the cards should agree now." }],
    reveal: { at: "odd", say: `Three of them gave in. One refuses to look the same way as the others.${to ? ` Typical ${to}.` : ""} Is it yours?` } }; } },
};
const neat = (s, most) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, most);
export function trickOf({ trick = "name", to = "", by = "", note = "", sign = "🎈", table = "green" }) {
  const who = neat(to, MOST.to), [cloth, back] = TABLES[table] ?? TABLES.green, r = (TRICKS[trick] ?? TRICKS.name).make(who);
  return parseRecipe({ name: who ? `A trick for ${who}` : "A trick for you", look: { table: cloth, back, symbol: sign }, note: neat(note, MOST.note) || "You are my favorite.", ...(neat(by, MOST.by) ? { by: neat(by, MOST.by) } : {}), ...r });
}
