import { parseRecipe, RecipeError, cardName } from "../core/recipe.js";
import { apply, amount, secrets, fromTop, laid, terms, plural } from "../core/table.js";
import { prove, start, inWords } from "../core/prove.js";
import { script } from "../core/script.js";
import { chatPrompt, changePrompt, fixPrompt } from "../core/prompt.js";
import { trickRoom } from "./maker.js";
import { lay, place, element, write, LABEL, DECK } from "./table-view.js";
import { copyNow, send, shelfOf, chatTrip } from "./trip.js";
import { EXAMPLES } from "./examples.js";

const source = document.documentElement.outerHTML; // the page as it arrived, for "Save as a page"
const $ = (id) => document.getElementById(id), table = $("table"), online = location.protocol.startsWith("http");
let guest = false, current = null, problems = [], failed = null, proof = null, act = 0, redraw = () => {}, making = false, example = false;

function toast(message) { $("toast").textContent = message; $("toast").classList.add("on"); clearTimeout(toast.timer); toast.timer = setTimeout(() => $("toast").classList.remove("on"), 3200); }
const copy = async (value, done) => toast((await copyNow(value)) ? done : "Your browser didn't allow copying."), kept = shelfOf("trickproof");
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
function trouble(title, list, { fixable = true } = {}) { const again = /^That isn/.test(title); if (again) list = ["This looks like ordinary chat. If your AI asked you something, answer it there first. Then copy its whole answer and paste it here. If it only chatted, send my request again."]; $("fix").textContent = again ? "Copy my request again" : "Copy a fix request for my AI"; $("fix").dataset.again = again ? "1" : "";
  problems = list; $("fix").hidden = !fixable; $("trouble").hidden = !list.length;
  $("trouble").querySelector("h3").textContent = title;
  $("trouble").querySelector("ul").replaceChildren(...(proof?.failed && current && !failed ? list.slice(0, 2) : list).map((p) => el("li", { textContent: p.replaceAll('"deck"', "the pack") })));
}

// THE SHOW. The page is the magician. It never learns which card you remember.
class Stopped extends Error {}
const wait = (ms, id) => new Promise((ok, no) => setTimeout(() => (id === act ? ok() : no(new Stopped())), ms));
function view(state, how) { redraw = () => place(table, state, { ...how, slow: 0 }); place(table, state, how); }
function speak(line, hint = "") { $("line").textContent = line; $("line").hidden = !line; $("hint").textContent = hint; }

// Waits for a button, or for a tap on a card or pile.
function ask(id, buttons, { onCard, onPile } = {}) {
  return new Promise((ok, no) => {
    const done = (v) => { clean(); $("hint").textContent = ""; id === act ? ok(v) : no(new Stopped()); };
    const clean = () => { $("buttons").replaceChildren(); table.onclick = null; table.classList.remove("tap"); ask.stop = null; };
    ask.stop = () => { clean(); no(new Stopped()); };
    $("buttons").replaceChildren(...buttons.map(([label, value, quiet]) => el("button", { textContent: label, className: quiet ? "" : "main", onclick: () => done(value) })));
    if (onCard || onPile) {
      table.classList.add("tap");
      table.onclick = (e) => {
        const card = e.target.closest(".card"), label = e.target.closest(".label");
        if (!card && !label) return;
        const v = (onCard ?? onPile)(card, label?.dataset.pile); if (v !== undefined) done(v);
      };
    }
    if (matchMedia("(pointer: fine)").matches && document.activeElement?.closest?.("#stage")) $("buttons").querySelector("button")?.focus();
  });
}
const pileWith = (s, card) => Object.keys(s.piles).find((k) => s.piles[k].some((c) => element(c) === card));

function dealt(recipe) {
  const pool = DECK.map((_, i) => i), fixed = recipe.setup.map((x) => DECK.indexOf(x.card)), free = pool.filter((i) => !fixed.includes(i));
  for (let i = free.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [free[i], free[j]] = [free[j], free[i]]; }
  return start(recipe, Array.from({ length: recipe.cards }, (_, i) => { const k = recipe.setup.findIndex((x) => x.at === i + 1); return (k < 0 ? free.pop() : fixed[k]) * 2; }));
}
const playing = (on) => document.body.classList.toggle("playing", on);
async function show(recipe) {
  const id = ++act; ask.stop?.(); playing(false); let s = dealt(recipe);
  lay(table, s.piles.deck, recipe.look?.symbol); view(s, { view: "fan" }); $("again").hidden = true;
  const next = (label = "Next") => ask(id, [[label, true]]);
  let shown = false; // cards are lying face up in columns

  async function step(st) {
    const line = st.say ?? "", p = st.pile;
    if (st.do === "repeat") {
      for (let k = 0; st.times === "any" || k < st.times; k++) {
        for (const x of st.steps) await step(x);
        if (st.times === "any") { speak("Again?", "As often as you like. It won't help you."); if (!(await ask(id, [["Again", true, true], ["That's enough", false]]))) break; }
      }
      return;
    }
    if (st.do === "number") { speak(line, `Think of a number from ${st.from} to ${st.to}. Keep it to yourself.`); await next("I have a number"); return; }
    if (st.do === "remember") {
      if (st.at === "any") { view(s, { view: "spread", pile: p, faces: 1 }); speak(line, "Remember one card. Don't tap it."); await next("I'll remember it"); }
      else if (secrets(st.at).length) { view(s, { view: "spread", pile: p, faces: 1, numbers: true }); speak(line, `Find the card at your number${st.from === "bottom" ? ", counted from the end" : ""}, and remember it.`); await next("I'll remember it"); }
      else { const c = s.piles[p][fromTop(st, s, s.piles[p]) - 1]; speak(line, line ? "" : "This one is yours. Remember it."); await wait(300, id); view(s, { hero: c }); await next("I'll remember it"); }
      view(s, {}); await wait(500, id); return;
    }
    if (st.do === "cut") {
      for (let k = 0; ; k++) {
        view(s, { view: "spread", pile: p }); speak(line, k ? "Cut again, or stop here." : "Tap anywhere in the cards to cut them there.");
        const at = await ask(id, k ? [["That's enough", -1]] : [], { onCard: (card) => { const i = s.piles[p].findIndex((c) => element(c) === card); return i < 0 ? undefined : i; } });
        if (at < 0) break;
        s = apply(s, st, at); view(s, { view: "spread", pile: p }); await wait(550, id);
      }
      view(s, {}); return;
    }
    if (st.do === "point" || (st.do === "stack" && st.piles.includes("theirs"))) {
      const named = st.do === "point" ? st.piles : laid(s).filter((k) => !st.piles.includes(k));
      if (!shown) view(s, {});
      speak(line, st.do === "point" ? "Tap a pile." : "Tap the pile with your card in it.");
      const pick = await ask(id, named.map((k) => [LABEL(k), k, true]), { onPile: (card, label) => { const k = label ?? pileWith(s, card); return named.includes(k) ? k : undefined; } });
      if (shown) { view(s, {}); await wait(420, id); shown = false; }
      s = apply(s, st, pick); view(s, {}); await wait(450, id); return;
    }
    if (st.do === "stack" && st.piles === "any") {
      const order = []; speak(line, "Tap the piles in any order. The first one goes on top.");
      while (order.length < laid(s).length) { const left = laid(s).filter((k) => !order.includes(k)); order.push(left.length === 1 ? left[0] : await ask(id, left.map((k) => [LABEL(k), k, true]), { onPile: (card, label) => { const k = label ?? pileWith(s, card); return left.includes(k) ? k : undefined; } })); }
      s = apply(s, st, order); view(s, {}); await wait(450, id); return;
    }
    if (shown) { view(s, {}); await wait(420, id); shown = false; }
    const hidden = st.cards !== undefined && secrets(st.cards).length;
    if (hidden && ["count", "move"].includes(st.do)) {
      // The friend does this one: a tap for every card.
      const t = terms(st.cards), digits = t.length === 1 && t[0].digits, plain = t.length === 1 && !digits;
      const max = st.do === "move" ? 60 : s.piles[p].length; let n = 0;
      const what = plain ? "your number" : digits ? "the digits of your number, added together" : String(st.cards).replace(t.find((x) => x.name).name, "your number");
      for (;;) {
        speak(line, `Tap the cards once for each card you ${st.do === "count" ? "count off" : `move from the ${st.from ?? "top"} to the ${st.from === "bottom" ? "top" : "bottom"}`}: ${what}.${n ? ` So far: ${n}.` : ""}`);
        const v = await ask(id, n ? [["Done", "done"]] : [], { onPile: (card, label) => ((label ?? pileWith(s, card)) === p && n < max ? "tap" : undefined) });
        if (v === "done") {
          const known = secrets(st.cards).every((k) => s.vars[k] !== undefined);
          if (known && amount(st.cards, s.vars) !== n) { speak(line, ""); toast(n < amount(st.cards, s.vars) ? "Check your counting. A few more." : "That's too many. Start the trick again."); if (n > amount(st.cards, s.vars)) { await ask(id, [["Start again", true]]); perform(); throw new Stopped(); } continue; }
          if (plain && !known) { const from = recipe.steps.find((x) => x.do === "number" && x.name === t[0].name); if (from && (n < from.from || n > from.to)) { toast(`Your number should be from ${from.from} to ${from.to}.`); if (n > from.to) { perform(); throw new Stopped(); } continue; } s = { ...s, vars: { ...s.vars, [t[0].name]: n } }; }
          break;
        }
        n++; s = apply(s, { ...st, cards: 1 }); view(s, {});
      }
      return;
    }
    if (hidden) for (const k of secrets(st.cards)) if (s.vars[k] === undefined) {
      const from = recipe.steps.find((x) => x.do === "number" && x.name === k); speak(line, "At a real table you would do this yourself while I look away. Here, tap your number.");
      s = { ...s, vars: { ...s.vars, [k]: await ask(id, Array.from({ length: from.to - from.from + 1 }, (_, i) => [String(from.from + i), from.from + i, true])) } };
    }
    s = apply(s, st);
    const busy = st.do === "deal" ? Math.min(60, 1500 / recipe.cards) : st.do === "down_under" ? 40 : 14;
    speak(line, "");
    if (st.show) { view(s, { view: "columns", slow: busy }); shown = true; await wait(busy * recipe.cards + 300, id); return; }
    view(s, { slow: busy }); await wait(500, id); await next();
  }

  try {
    if (recipe.intro) { const hello = example, to = recipe.name.match(/^A trick for (.+)$/)?.[1], hi = to ? `${to}, ` : "";
      document.body.classList.toggle("hello", hello);
      if (guest) speak(recipe.by ? `${hi}${recipe.by} has a card trick for you.` : `${hi || "Hello, "}here is a card trick, just for you.`, to && recipe.intro.startsWith(hi) ? recipe.intro[hi.length].toUpperCase() + recipe.intro.slice(hi.length + 1) : recipe.intro);
      else if (hello) speak("Their name is in it, and your message is on the back of their card."); else speak(recipe.intro, recipe.setup.length ? "" : "The cards are shuffled.");
      await next(guest ? "I'm ready" : hello ? "Try it on me" : "Try it first"); document.body.classList.remove("hello");
      if (hello) { playing(true); speak(recipe.intro, recipe.setup.length ? "" : "The cards are shuffled."); await next("I'm ready"); } }
    playing(true); view(s, {}); await wait(450, id);
    for (const st of recipe.steps) await step(st);
    if (shown) { view(s, {}); await wait(420, id); }
    const r = recipe.reveal, pile = s.piles[r.pile]; let c;
    speak(r.say ?? "Is this your card?", "");
    if (r.at === "odd") { view(s, { view: "spread", pile: r.pile }); await wait(1600, id); c = pile.filter((x) => x & 1).length === 1 ? pile.find((x) => x & 1) : pile.find((x) => !(x & 1)); }
    else { view(s, {}); await wait(900, id); c = pile?.[fromTop(r, s, pile) - 1]; }
    view(s, { hero: c }); await wait(700, id);
    if (r.card !== "theirs") { speak(r.say ?? "", `The ${cardName(r.card)}, as promised.`); await ask(id, [["How?!", true]]); }
    else if (!(await ask(id, [["That's my card. How?!", true], ["No", false, true]]))) { speak("Then somebody pointed at the wrong pile, or remembers the wrong card.", proof?.works ? "This trick was played through every way it can go, and the ending was right every time." : "This trick isn't proven to work yet."); await ask(id, [["Try again", true]]); perform(); return; }
    if (recipe.note) { speak("Then turn it over.", ""); await wait(500, id); write(c, recipe.note, recipe.by); view(s, { hero: c, note: true }); await wait(1300, id); }
    if (guest) {
      speak("How? I'm not telling.", `Ask ${recipe.by || "the person who sent you this"}.`);
      if (!(await ask(id, [["Fool someone back", false], ["Again", true, true]]))) begin(); else perform();
      return;
    }
    playing(false); if (recipe.note) { speak("That's what they will see.", ""); await ask(id, [["Again", true, true]]); perform(); return; }
    speak("Now you know who to fool next.", "The secret is written down for you.");
    if (await ask(id, [["Show me the secret", true], ["Watch it again", false, true]])) { $("secret").open = true; $("secret").scrollIntoView({ behavior: "smooth" }); $("again").hidden = false; } else perform();
  } catch (e) { if (!(e instanceof Stopped)) { console.error(e); speak("The cards got mixed up. Start again.", ""); $("again").hidden = false; } }
}
function perform() { if (current) show(current); }
function friend(on) { document.body.classList.toggle("friend", on); setTimeout(() => redraw(), 30); }

// THE SECRET, for real cards.
function writeSecret(recipe) {
  const x = script(recipe), item = (s) => el("li", {}, el("b", { className: s.who, textContent: s.who === "friend" ? "Friend" : "You" }), ` ${s.what}`, ...(s.say ? [el("q", { textContent: s.say })] : []), ...(s.steps ? [el("ol", {}, ...s.steps.map(item))] : []));
  $("script").replaceChildren(el("h2", { textContent: recipe.name, className: "onpaper" }), el("p", {}, el("b", { textContent: "Before you start" }), ` ${x.prepare}`), ...(x.intro ? [el("q", { textContent: x.intro })] : []), el("ol", {}, ...x.steps.map(item)), el("p", {}, el("b", { textContent: "The ending" }), ` ${x.reveal.what}`), ...(x.reveal.say ? [el("q", { textContent: x.reveal.say })] : []));
}
function writeProof(p) {
  const n = p.endless ? p.situations : p.ways, cells = Math.min(n, 364), bad = p.works ? 0 : Math.max(1, Math.round((cells * (p.failed ?? 1)) / p.ways));
  $("proof").replaceChildren(...(n ? Array.from({ length: cells }, (_, i) => el("i", { className: i < bad ? "bad" : "", style: `animation-delay:${Math.round((i / cells) * 900)}ms` })) : []));
  $("facts").textContent = inWords(p);
}

function open(input, { key = null, shared = false, still = false } = {}) {
  let recipe;
  try { recipe = parseRecipe(input); proof = prove(recipe); } catch (e) {
    if (!(e instanceof RecipeError)) console.error(e);
    failed = shared ? null : input;
    trouble(typeof input === "string" && !/\{\s*["\u201c\u201d]/.test(input) ? "That isn't a trick yet" : "Your AI slipped up. Send it this:", e instanceof RecipeError ? e.problems : ["trickproof couldn't play this trick. Ask your AI for a simpler one."], { fixable: !shared });
    return false;
  }
  current = recipe; failed = null; trouble("This trick doesn't work yet", proof.problems); makeLink(recipe); writeSecret(recipe); writeProof(proof);
  document.title = `${recipe.name}, a trickproof card trick`; $("title").textContent = recipe.name;
  const look = recipe.look ?? {}; document.body.style.setProperty("--table", look.table ?? "#23433d"); document.body.style.setProperty("--back", look.back ?? "#c8553d");
  $("secret").open = false; guest = shared; example = Object.hasOwn(EXAMPLES, key ?? ""); if (!making) $("sendit").hidden = true; $("yours").textContent = mineNow() ? "Edit" : "Fool a friend"; $("send").hidden = !proof.works; $("secret").hidden = shared || !proof.works;
  for (const b of $("shelf").children) b.setAttribute("aria-current", String(b.dataset.key === key));
  if (still) act++; else if (proof.works) perform(); else { act++; ask.stop?.(); $("buttons").replaceChildren(); speak("I can't do this one yet.", "The proof found a way it goes wrong."); $("again").hidden = true; const s = start(recipe, Array.from({ length: recipe.cards }, (_, i) => i * 2)); lay(table, s.piles.deck, look.symbol); view(s, {}); }
  return true;
}

// Making a trick for a friend. The table shows what they will get, and Done plays it on you first.
const mineNow = () => { const n = $("shelf").querySelector("[aria-current=true]")?.dataset.mine?.slice(4); return n === undefined ? null : kept.list()[n]?.made ?? null; };
let hand = { of: "", cards: [] }; // the same cards in the same order for as long as the trick stays the same
const room = trickRoom({ box: $("bench"), show(recipe, tab, hint) {
  open(recipe, { still: true }); ask.stop?.(); document.body.classList.remove("hello"); $("done").textContent = tab === "look" ? "Done" : "Next"; $("buttons").replaceChildren(); $("again").hidden = true; const of = JSON.stringify([current.cards, current.setup]); if (hand.of !== of) hand = { of, cards: [...dealt(current).piles.deck] }; const s = start(current, [...hand.cards]); lay(table, s.piles.deck, current.look.symbol); speak(hint, tab === "note" ? "" : `“${current.intro}”`);
  if (tab === "note") { const c = s.piles.deck[0]; write(c, current.note, current.by); view(s, { hero: c, note: true }); } else view(s, { view: "fan" });
} });
function make(on) { making = on; document.body.classList.toggle("making", on); if (on) $("sendit").hidden = true; }
function begin() { const old = guest ? null : mineNow(); friend(false); guest = false; make(true); playing(false); if (innerWidth <= 820) scrollTo({ top: 0 }); room.start(old); }
$("yours").onclick = begin;
$("done").onclick = () => { if (room.next()) return; const r = room.done(); make(false); history.replaceState(null, "", location.pathname + location.search); open(r.recipe); kept.keep({ name: r.label, text: JSON.stringify(r.recipe), made: r.made }); showMine("mine0"); $("yours").textContent = "Edit"; $("sendit").hidden = false; speak(current.intro, "Try it on yourself first, or send it now."); };
$("sendit").onclick = () => {
  if (!online) { $("save").onclick(); return; } if (!link) return;
  const to = mineNow()?.to?.trim(), b = $("sendit"), done = `Link copied. Now paste it in a message to ${to || "your friend"}.`;
  send({ title: document.title, url: link, copied: done, say: (m) => { if (m !== done) { toast(m); return; } speak(done); b.textContent = "Copied"; clearTimeout(b.timer); b.timer = setTimeout(() => { b.textContent = "Send it"; }, 3000); } });
};

const mode = () => document.querySelector("[name=mode]:checked").value;
const hints = { new: "A trick for my grandpa, who was a train driver", change: "Make it about pirates, and let my friend cut the cards" };
document.querySelectorAll("[name=mode]").forEach((r) => (r.onchange = () => { $("wish").placeholder = hints[mode()]; }));
$("wish").placeholder = hints.new;
const travel = chatTrip({ shelf: kept, say: toast, request: () => mode() === "change" && current ? changePrompt($("wish").value, current) : chatPrompt($("wish").value), answer: async (t) => { $("answer").value = t; await readAnswer(); if (!$("trouble").hidden) $("trouble").scrollIntoView({ block: "center" }); } });
$("fix").onclick = () => travel.leave($("fix").dataset.again ? chatPrompt($("wish").value) : fixPrompt(problems, failed ?? current));
let typing;
function readAnswer() {
  if (!$("answer").value.trim()) { trouble("", []); return; }
  if (travel.own($("answer").value)) return;
  if (open($("answer").value)) { travel.home(!problems.length); if (!problems.length) { kept.keep({ name: String(current?.name ?? current?.recipe?.name ?? document.title), text: $("answer").value }); showMine("mine0"); } history.replaceState(null, "", location.pathname + location.search); if (proof.works) toast("Proven. Try it on yourself."); if (proof.works && innerWidth <= 820) scrollTo({ top: 0, behavior: "smooth" }); }
}
$("answer").addEventListener("paste", () => setTimeout(readAnswer));
$("answer").addEventListener("input", (e) => { clearTimeout(typing); if (e.inputType !== "insertFromPaste") typing = setTimeout(readAnswer, 700); });
$("again").onclick = perform;
$("print").onclick = () => { $("secret").open = true; print(); };
new ResizeObserver(() => redraw()).observe(table);

// A link holds the whole trick after the #, which browsers never send to a server.
const squeeze = async (stream, bytes) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
async function pack(recipe) {
  const z = await squeeze(new CompressionStream("deflate-raw"), new TextEncoder().encode(JSON.stringify(recipe)));
  return btoa(String.fromCharCode(...z)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function unpack(s) {
  const bytes = Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(), decoder = new TextDecoder();
  let out = "";
  for (let part; !(part = await reader.read()).done;) { out += decoder.decode(part.value, { stream: true }); if (out.length > 60000) { reader.cancel(); throw new Error("too long"); } }
  return out + decoder.decode();
}
let link = ""; // made when a trick opens, because Safari only allows copying right at the click
function makeLink(recipe) { link = ""; if (online) pack(recipe).then((z) => { if (recipe === current) link = `${location.origin}${location.pathname}#trick=${z}`; }, () => {}); }
$("share").hidden = !online; if (!online) $("save").classList.add("main");
$("share").onclick = () => { if (link) send({ title: document.title, url: link, copied: "Link copied. It fools whoever opens it.", say: toast }); };
$("save").onclick = () => {
  if (!current) return;
  const tag = "script", data = `<${tag} type="application/json" id="trick-recipe">${JSON.stringify(current).replace(/</g, "\\u003c")}</${tag}>`;
  const clean = source.replace(/<script type="application\/json" id="trick-recipe">.*?<\/script>/s, ""), at = clean.lastIndexOf(`<${tag} type="module">`);
  const a = el("a", { href: URL.createObjectURL(new Blob([`<!doctype html>\n${clean.slice(0, at)}${data}${clean.slice(at)}`], { type: "text/html" })), download: `${current.name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "trick"}.html` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); toast("Saved. Send the file to someone and let them open it.");
};
const brokenLink = () => trouble("This link is broken", ["Part of the link is missing. Ask for it again, or start a new trick."], { fixable: false });
async function fromLink() {
  if (!location.hash.startsWith("#trick=")) return false;
  const found = location.hash.match(/^#trick=([\w-]+)$/) ?? [];
  try { if (!found[1] || found[1].length > 20000) throw new Error("too long"); if (!open(await unpack(found[1]), { shared: true })) return false; friend(proof.works); return true; } catch { brokenLink(); return false; }
}
addEventListener("hashchange", fromLink);
addEventListener("click", () => $("toast").classList.remove("on"), true); // a message never covers what comes next

// Your own come first. They are kept in this browser only.
function showMine(now = "") {
  $("shelf").querySelectorAll("[data-mine]").forEach((b) => b.remove()); $("forget").hidden = !kept.list().length && !kept.wish;
  const at = $("shelf").querySelector("button:not(#begin)"); if (now) for (const b of $("shelf").querySelectorAll("button")) b.setAttribute("aria-current", "false");
  kept.list().filter((o) => typeof o.text === "string" && typeof o.name === "string").forEach((o, i) => {
    const b = document.createElement("button"); b.dataset.key = b.dataset.mine = `mine${i}`; b.title = o.name; b.setAttribute("aria-label", o.name); b.append(Object.assign(document.createElement("span"), { textContent: "⭐" })); b.append(true ? o.name : Object.assign(document.createElement("small"), { textContent: o.name }));
    b.setAttribute("aria-current", String(b.dataset.key === now)); b.onclick = () => { if (false) return; history.replaceState(null, "", location.pathname + location.search); $("answer").value = ""; open(o.text, { key: b.dataset.key }); scrollTo({ top: 0 }); }; $("shelf").insertBefore(b, at);
  });
}
$("forget").onclick = () => { const mid = making; if (mid) { room.leave(); make(false); perform(); } kept.clear(); $("wish").value = ""; travel.home(); showMine(); travel.clean(mid); toast("Forgotten. Nothing of yours is kept here now."); };
for (const [key, r] of Object.entries(EXAMPLES)) {
  const b = el("button", { onclick: () => { history.replaceState(null, "", location.pathname + location.search); $("answer").value = ""; open(r, { key }); if (innerWidth <= 820) scrollTo({ top: 0, behavior: "smooth" }); } }, el("span", { textContent: r.look.symbol }), r.name);
  b.dataset.key = key; $("shelf").append(b);
}
// On a phone the first screen starts with a way to make your own.
{ const b = document.createElement("button"); b.id = "begin"; b.setAttribute("aria-label", "Make your own"); b.append(Object.assign(document.createElement("span"), { textContent: "+" }), "Make your own"); b.onclick = begin; $("shelf").prepend(b); }
showMine();
const given = $("trick-recipe"); // set when somebody saved this page with a trick inside
if (!(await fromLink())) {
  const [key, r] = Object.entries(EXAMPLES)[0];
  if (given) { if (open(given.textContent, { shared: true })) friend(proof.works); } else open(r, { key });
  if (location.hash.startsWith("#trick=")) brokenLink();
}
