// Joins the source modules into one HTML file that works offline, and refreshes the agent skill.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GUIDE, EXAMPLE } from "../src/core/prompt.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const ORDER = ["liars", "stubborn", "name", "last", "prediction"];
const virtual = { "src/web/examples.js": `export const EXAMPLES = {${ORDER.filter((k) => fs.existsSync(path.join(root, `examples/${k}.json`))).map((k) => `${JSON.stringify(k)}: ${JSON.stringify(JSON.parse(read(`examples/${k}.json`)))}`).join(",\n")}};` };

// Every module becomes a function that returns its exports, so names never clash.
function bundle(entry) {
  const ids = new Map(), out = [];
  const visit = (file) => {
    if (ids.has(file)) return ids.get(file);
    const id = `m${ids.size}`; ids.set(file, id);
    const names = [];
    let code = (virtual[file] ?? read(file)).replace(/^import\s*\{([^}]*)\}\s*from\s*"([^"]+)";?[ \t]*$/gm, (_, list, from) =>
      `const {${list.replace(/\s+as\s+/g, ": ")}} = ${visit(path.posix.join(path.posix.dirname(file), from))};`);
    if (/^import /m.test(code)) throw new Error(`unsupported import in ${file}`);
    code = code.replace(/^export\s+(const|let|class|async function|function)\s+([\w$]+)/gm, (_, kind, name) => { names.push(name); return `${kind} ${name}`; });
    if (/^export\s+let /m.test(virtual[file] ?? read(file))) throw new Error(`"export let" would be frozen at its first value in ${file}`);
    if (/^export /m.test(code) || /^(const|let) [\w$]+ = [^;{(\n]*, [\w$]+ = /m.test(code.split("\n").filter((l) => names.some((n) => l.startsWith(`const ${n} =`))).join("\n"))) throw new Error(`unsupported export in ${file}`);
    out.push(`// ${file}\nconst ${id} = await (async () => {\n${code}\nreturn { ${names.join(", ")} };\n})();`);
    return id;
  };
  visit(entry);
  return out.join("\n");
}

const script = bundle("src/web/app.js").replace(/<\/script/gi, "<\\/script");
const html = read("src/web/index.html").replace("/*STYLE*/", () => read("src/web/style.css")).replace("/*SCRIPT*/", () => script);
const skill = `---
name: trickproof
description: Invent a self-working card trick with real playing cards and prove that it works for every choice the spectator can make. Use when someone asks for a card trick, a magic trick with cards, a mind-reading or prediction trick, or wants to check whether a card trick always works. Produces a script to perform and a page that performs the trick by itself.
license: MIT
---

# trickproof

You describe the trick as a small JSON recipe. The trickproof program plays it through every possible choice and says whether the ending is always right. Never tell someone a trick works before trickproof has said so.

## Steps

1. Write the recipe to a file such as \`trick.json\`, following the guide below.
2. Run \`node <trickproof folder>/bin/trickproof.mjs make trick.json\`. The trickproof folder is two levels above this file.
3. If the trick fails, it says how often, gives an example and tells you where the card really ends up. Change the recipe and run it again until it is proven.
4. Give the user the HTML page, which performs the trick on whoever opens it, and the secret script, which the program prints.

## Recipe guide

${GUIDE}

## Example

\`\`\`json
${EXAMPLE}
\`\`\`
`;
const front = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>trickproof: ask any AI for a card trick that always works</title>
<meta property="og:title" content="A card trick for you">
<meta property="og:description" content="Remember a card. Don't tell anyone.">
<meta property="og:type" content="website">
<meta property="og:image" content="https://ravistakumar.github.io/trickproof/docs/page.png">
<meta name="twitter:card" content="summary_large_image">
<script>location.replace("trickproof.html" + location.hash)</script>
<a href="trickproof.html">Open trickproof</a>
</html>
`;
const files = { "trickproof.html": html, "index.html": front, "skills/trickproof/SKILL.md": skill };
let stale = 0;
for (const [f, body] of Object.entries(files)) {
  const old = fs.existsSync(path.join(root, f)) ? read(f) : null;
  if (process.argv.includes("--check")) { if (old !== body) { console.error(`${f} is out of date. Run: npm run build`); stale = 1; } }
  else { fs.writeFileSync(path.join(root, f), body); console.log(`${f}  ${(body.length / 1024).toFixed(0)} KB`); }
}
process.exitCode = stale;
