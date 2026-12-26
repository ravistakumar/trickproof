# trickproof

**Send a friend a card trick with their name in it. It always finds their card, and your message is on the back. Or ask any AI for a new trick.**

**[Open trickproof](https://ravistakumar.github.io/trickproof/)** on your phone or computer. Nothing to install, no account.

[![A card turns over, and its back says I ate your last cookie, Dad. Someone presses Fool a friend, says it is for Maya from Dad, picks a trick, writes that message and picks a fox for the cards. They press Send it, and a friend opens the link, cuts the cards and remembers the one on top. The page spells their name with the cards, finds their card and turns it over to show the message. Then someone asks an AI for a trick with a stubborn goat, copies its answer and pastes it back, and the page checks every way it can go. They copy a link to send that one too.](docs/film.gif)](docs/film.mp4)

<sub>63 seconds, no sound. [Sharper video](docs/film.mp4). The page is real. The chats are mock-ups, and the AI's answer is [one of the examples](examples/stubborn.json).</sub>

## Fool a friend

1. [Open trickproof](https://ravistakumar.github.io/trickproof/) and press **Fool a friend**. Type their name and yours.
2. Pick a trick: their name finds the card, their secret number does, you read their mind, or one card is as stubborn as they are.
3. Write a message, dress up the cards and press **Done**.
4. Press **Send it**. On a phone, pick who gets it. On a computer the link is copied, so paste it into a message.

Your friend picks a card, and the page finds it without ever asking which one it was. Then the card turns over, and your message is on the back. No AI needed. Every one of these tricks is played through every way it can go before it is sent.

You can do the same trick with real cards: open **The secret, for real cards**.

## Ask an AI for a new trick

1. [Open trickproof](https://ravistakumar.github.io/trickproof/).
2. Say what kind of trick you want and tap **ChatGPT**, **Claude** or **Gemini**. Your request is copied and the chat opens: paste it there and send it. Any other chatbot works too. The answer looks like code. That is right: copy all of it.
3. Come back and press **Paste the answer**. If the trick is proven, it starts, and you are the first one to be fooled.
4. Now fool a friend. Press **Copy a link** (**Share** on a phone) and send it, or open **The secret, for real cards** and do it yourself.

The whole app is one file, so you can also keep it: open [`trickproof.html`](trickproof.html) here on GitHub, press the download button, and open the saved file on your computer. It works offline. trickproof itself sends nothing anywhere: the only thing that sees your idea is the chatbot you paste it into.

![The page asks you to remember a card, deals three piles, and turns over the right one](docs/demo.gif)

## How it works

Chatbots love to invent card tricks, and they can't tell whether a trick works. trickproof can: it plays the trick through every card your friend could pick, every place they could cut and every number they could think of. If the ending is wrong even once, it says when, and where the card really ended up. Paste that back to your AI and it can fix the trick.

What you get:

- **A page that performs the trick by itself.** Send it to someone. It fools them without ever asking which card is theirs.
- **The secret script** for doing it at a real table, with what to do and what to say. No sleight of hand.

```mermaid
flowchart TD
    A[Your idea] --> B[Your AI writes<br/>a small recipe]
    B --> C[trickproof<br/>plays every way it can go]
    C -->|good| D[Fool a friend]
    C -->|a problem| E[A message to paste<br/>back to your AI]
    E --> B
```

## Let your AI agent do all of it

You need [Node.js](https://nodejs.org) 20 or newer and a copy of this repository. There is nothing else to install.

**Apps that support MCP** (Claude Desktop, Cursor and many others): add this to the app's MCP settings, with your own path.

```json
{
  "mcpServers": {
    "trickproof": { "command": "node", "args": ["/path/to/trickproof/bin/trickproof.mjs", "mcp"] }
  }
}
```

Then say "make a card trick about my cat". The page lands in a `trickproof` folder in your home folder.

**Coding agents** (Claude Code, Codex and others that read skills): point the agent at [`skills/trickproof/SKILL.md`](skills/trickproof/SKILL.md).

**Scripts:**

```bash
node bin/trickproof.mjs make examples/stubborn.json
```

It exits with 0 when the trick is proven and 1 when it needs changes, and says which. `--json` prints the same as data.

## What a recipe looks like

<details>
<summary>See a complete example</summary>

This is all the AI has to write. Your friend may repeat the middle part a hundred times and it still works:

```json
{
  "name": "The stubborn one",
  "cards": 4,
  "steps": [
    { "do": "remember", "at": "bottom", "say": "Peek at the bottom card. That's your goat." },
    { "do": "move", "cards": 1 },
    { "do": "turn", "cards": 1 },
    { "do": "repeat", "times": "any", "steps": [
      { "do": "cut", "say": "Cut them. Anywhere." },
      { "do": "turn", "cards": 2, "say": "And I turn the top two over together. Ruin it." }
    ] },
    { "do": "turn", "cards": 1 },
    { "do": "move", "cards": 1 },
    { "do": "move", "cards": 1 },
    { "do": "turn", "cards": 1 }
  ],
  "reveal": { "at": "odd", "say": "One goat refuses to look the same way as the others. Is it yours?" }
}
```

There are twelve things to do with the cards, from cutting and dealing to thinking of a secret number. The full format is in the [guide the AI reads](skills/trickproof/SKILL.md), and there are five tricks to start from in [`examples`](examples).

</details>

## Good to know

- "Proven" means every possible way was played and the ending was right each time. It covers the order of the cards. It can't stop someone from miscounting, forgetting their card or pointing at the wrong pile.
- A cut means lifting some cards off the top and putting the rest on them. A riffle shuffle in the middle of a trick is not something trickproof can prove, so recipes can't ask for one.
- The methods behind the five examples are old and shared by magicians everywhere. The stories are new.
- A saved page doesn't show the secret, but anyone who reads its code can find it.

## Licence

[MIT](LICENSE). The tricks you make are yours.
