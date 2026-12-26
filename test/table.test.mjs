import test from "node:test";
import assert from "node:assert/strict";
// Just enough of a page to lay cards on.
class El {
  constructor(tag) { this.tag = tag; this.kids = []; this.className = ""; this.dataset = {}; this.parentNode = null; this.style = { setProperty() {} }; this.clientWidth = 800; this.clientHeight = 500; this.offsetWidth = 1; const me = this, list = () => me.className.split(" ").filter(Boolean); this.classList = { contains: (c) => list().includes(c), add: (c) => { if (!list().includes(c)) me.className = [...list(), c].join(" "); }, remove: (c) => { me.className = list().filter((x) => x !== c).join(" "); }, toggle: (c, on = !list().includes(c)) => me.classList[on ? "add" : "remove"](c) }; }
  append(...k) { for (const x of k) { if (x instanceof El) x.parentNode = this; this.kids.push(x); } } replaceChildren(...k) { for (const x of this.kids) if (x instanceof El) x.parentNode = null; this.kids = []; this.append(...k); } remove() { this.parentNode.kids = this.parentNode.kids.filter((x) => x !== this); this.parentNode = null; }
  querySelectorAll(s) { return this.kids.filter((k) => k instanceof El).flatMap((k) => [...(k.classList.contains(s.slice(1)) ? [k] : []), ...k.querySelectorAll(s)]); } querySelector(s) { return this.querySelectorAll(s)[0] ?? null; }
}
globalThis.document = { createElement: (t) => new El(t) };
const { lay, place, write, element } = await import("../src/web/table-view.js");

test("the same cards stay on the table and only change their backs", () => {
  const table = new El("div"), deck = [0, 8, 20, 34], show = (codes, sign) => { lay(table, codes, sign); const fresh = table.classList.contains("fresh"); place(table, { piles: { deck: codes } }, { view: "fan" }); return fresh; };
  assert.equal(show(deck, "★"), true, "new cards start without a glide"); assert.equal(table.classList.contains("fresh"), false, "and glide from then on");
  const first = deck.map(element), spots = first.map((e) => e.style.transform); write(deck[0], "Hello Maya", "Dad"); assert.ok(first[0].querySelector(".back").classList.contains("note"));
  assert.equal(show(deck, "♥"), false); assert.deepEqual(deck.map(element), first); assert.deepEqual(first.map((e) => e.style.transform), spots);
  for (const e of first) { const b = e.querySelector(".back"); assert.equal(b.className, "back"); assert.deepEqual(b.kids, ["♥"]); }
  assert.equal(show([0, 8, 20, 40], "♥"), true); assert.notEqual(element(0), first[0]); assert.equal(table.querySelectorAll(".card").length, 4);
});
