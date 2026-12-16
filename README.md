# AI Chat Bot

A simple web chat bot powered by Google Gemini. You type in a chat window in your browser, and the reply streams in as it is written. The bot remembers everything said earlier in the conversation, and **New chat** starts over.

It runs on the **free tier** of the Gemini API, so you don't need a credit card.

## What you need

- **Node.js** (version 20.12 or newer). Download the "LTS" installer from [nodejs.org](https://nodejs.org/) and click through it with the default options.
- **VS Code** (or any editor).
- **A free Gemini API key** (steps below).

## 1. Get a free Gemini API key

1. Go to [Google AI Studio](https://aistudio.google.com/apikey) and sign in with your Google account.
2. Click **Create API key**. If it asks for a project, let it create one for you.
3. Copy the key. It's a long string of letters and numbers.

Keep this key private. Don't share it or paste it into code that gets committed to GitHub.

## 2. Get the code

In VS Code, open the **Terminal** menu and choose **New Terminal**, then run:

```bash
git clone https://github.com/TheGaneshPatil11/demo.git
cd demo
npm install
```

Then open the folder in VS Code with **File > Open Folder…** and pick `demo`.

## 3. Add your key

1. In VS Code's file list, right-click `.env.example`, choose **Copy**, then right-click and **Paste**. Rename the copy to exactly `.env`.
   (Or in the terminal on Windows: `copy .env.example .env`; on Mac/Linux: `cp .env.example .env`.)
2. Open `.env` and paste your key after the `=` sign, with no spaces or quotes:

   ```
   GEMINI_API_KEY=AIza...your-key...
   ```

3. Save the file. `.env` is listed in `.gitignore`, so it is never committed to GitHub.

## 4. Run it

In the VS Code terminal:

```bash
npm start
```

When you see `Chat bot running at http://localhost:3000`, open <http://localhost:3000> in your browser and start chatting. To stop the server, click in the terminal and press **Ctrl+C**.

## Free tier limits

The free tier limits how many messages you can send per minute and per day. If you hit a limit, the chat shows a message saying so. Wait a minute (or until the next day) and try again. You can see your exact limits in [Google AI Studio](https://aistudio.google.com/). Google may use what you send on the free tier to improve its products, so don't type anything private.

## Settings

Set these in `.env`:

| Variable | Default | What it does |
| --- | --- | --- |
| `GEMINI_API_KEY` | (required) | Your Gemini API key |
| `GEMINI_MODEL` | `gemini-3.8-flash` | Which Gemini model to use. `gemini-3.5-flash-lite` is lighter and faster |
| `SYSTEM_PROMPT` | A friendly general assistant | Instructions that shape the bot's personality and focus |
| `PORT` | `3000` | Port the server listens on |

## How it works

- `server.js` is a small [Express](https://expressjs.com/) server. It serves the chat page and has one endpoint, `POST /api/chat`, which sends the conversation to Gemini with Google's official [`@google/genai`](https://www.npmjs.com/package/@google/genai) SDK and streams the reply back to the browser.
- `public/` holds the chat page (`index.html`, `style.css`, `app.js`) in plain HTML, CSS and JavaScript with no build step.
- The browser keeps the conversation and sends the whole history with every message, so Gemini has the context. Your API key stays on the server and is never sent to the browser.

## Troubleshooting

- **"GEMINI_API_KEY is not set"**: make sure the file is named exactly `.env` (not `.env.txt` or `.env.example`) and is in the `demo` folder next to `server.js`.
- **"Gemini rejected the request"**: the key is probably wrong. Copy it again from AI Studio into `.env`, save, then stop the server with Ctrl+C and run `npm start` again.
- **`npm` is not recognized**: Node.js isn't installed, or VS Code was open while you installed it. Close and reopen VS Code.
