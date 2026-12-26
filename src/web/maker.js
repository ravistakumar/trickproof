// "Fool a friend": who it is for, which trick, the words on the back of their card, and the look of the cards.
import { TRICKS, TABLES, SIGNS, MOST, trickOf } from "../core/yours.js";
const TABS = { who: ["👤", "Who"], trick: ["🪄", "Trick"], note: ["✍️", "Message"], look: ["🎨", "Cards"] }, HINT = { who: "Who will you fool?", trick: "Pick a trick. They all work, every time.", note: "Their card turns over at the end, and this is on the back.", look: "Dress up the cards." };
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

// "show" lays the trick on the table, or the card with the message. Nothing is performed yet.
export function trickRoom({ box, show }) {
  const blank = () => ({ trick: "name", to: "", by: "", note: "", sign: "🎈", table: "green" }); let d = blank(), tab = "who";
  const put = () => show(trickOf(d), tab, HINT[tab]), change = (next) => { d = { ...d, ...next }; put(); };
  const field = (label, key, hold) => { const f = el(key === "note" ? "textarea" : "input", { ...(key === "note" ? { rows: 2 } : { type: "text" }), maxLength: MOST[key], value: d[key], placeholder: hold, autocomplete: "off", enterKeyHint: "done", oninput: () => change({ [key]: f.value }), onkeydown: (e) => { if (e.key === "Enter") f.blur(); } }); f.setAttribute("aria-label", label); return f; };
  const pick = (on, label, act, ...kids) => { const b = el("button", { className: "pick", title: label, onclick: () => { act(); draw(); } }, ...kids); b.setAttribute("aria-label", label); b.setAttribute("aria-pressed", String(on)); return b; };
  const rows = {
    who: () => [el("div", { className: "row who" }, el("label", {}, "For", field("Who is it for?", "to", "Maya")), el("label", {}, "from", field("Who is it from?", "by", "you")))],
    trick: () => [el("div", { className: "row tricks" }, ...Object.entries(TRICKS).map(([k, t]) => pick(d.trick === k, t.name, () => change({ trick: k }), el("span", { textContent: t.icon }), t.name)))],
    note: () => [field("Your message", "note", "You are my favorite."), el("div", { className: "row ideas" }, ...["Happy birthday!", "I love you.", "You owe me a coffee."].map((t) => pick(d.note === t, t, () => change({ note: t }), t)))],
    look: () => [el("div", { className: "row signs" }, ...SIGNS.map((s) => pick(d.sign === s, s, () => change({ sign: s }), s))), el("div", { className: "row cloths" }, ...Object.entries(TABLES).map(([k, [cloth, back]]) => { const b = pick(d.table === k, k, () => change({ table: k }), el("i")); b.style.setProperty("--cloth", cloth); b.style.setProperty("--card", back); return b; }))],
  };
  function draw() {
    const tabs = el("div", { className: "tabs" }); tabs.setAttribute("role", "tablist");
    for (const [k, [icon, name]] of Object.entries(TABS)) { const b = el("button", { onclick: () => { tab = k; put(); draw(); } }, el("span", { textContent: icon }), name); b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(tab === k)); tabs.append(b); }
    box.replaceChildren(tabs, el("div", { className: `tray at-${tab}` }, ...rows[tab]()));
  }
  // Every step leads on to the next one, so nobody misses the message.
  const next = () => { const to = { who: "trick", trick: "note", note: "look" }[tab]; if (!to) return false; tab = to; put(); draw(); return true; };
  return { next, start(old) { d = old ? { ...blank(), ...old } : blank(); tab = "who"; box.hidden = false; put(); draw(); }, done() { box.hidden = true; return { recipe: trickOf(d), made: { ...d }, label: d.to.trim() || TRICKS[d.trick].name }; }, leave() { box.hidden = true; } };
}
