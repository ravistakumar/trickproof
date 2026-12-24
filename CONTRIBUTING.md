# Contributing

New example tricks and new things to do with the cards are the most welcome contributions.

- No dependencies. You need Node.js 20 or newer and nothing else.
- `src/core/table.js` holds the rules: what each step does to the piles. The prover and the page both use it, so what you watch is what was checked.
- `src/core/prove.js` plays a trick through every choice. `src/core/script.js` writes the secret script for real cards.
- `src/core/prompt.js` is what every AI reads. If you add a step, explain it there, in `script.js` and in the page too.
- `src/web` is the page. `npm run build` joins everything into `trickproof.html` and refreshes `skills/trickproof/SKILL.md`. Commit both.
- `npm test` compares the prover with a second, simpler player that really shuffles 52 different cards and makes random choices.

If a trick is called proven but fails with real cards, please open an issue with the recipe. That is the most useful bug report there is.
