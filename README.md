# AI Chat Bot

A simple web chat bot powered by [Claude](https://www.anthropic.com/claude). You type in a chat window in your browser, and Claude's reply streams in as it is written. The bot remembers everything said earlier in the conversation.

It is a small Node.js app:

- `server.js` is an [Express](https://expressjs.com/) server. It serves the web page and has one endpoint, `POST /api/chat`, which sends the conversation to the Claude API with the official [Anthropic SDK](https://github.com/anthropics/anthropic-sdk-typescript) and streams the reply back to the browser.
- `public/` holds the chat page (`index.html`, `style.css`, `app.js`), written in plain HTML, CSS and JavaScript with no build step.

Your API key stays on the server and is never sent to the browser.

## Requirements

- [Node.js](https://nodejs.org/) 20.12 or newer
- A Claude API key from the [Claude Console](https://platform.claude.com/) (API usage is billed to that account)

## Setup

```bash
git clone https://github.com/TheGaneshPatil11/demo.git
cd demo
npm install
cp .env.example .env
```

Open `.env` and paste your API key after `ANTHROPIC_API_KEY=`. The `.env` file is listed in `.gitignore`, so it is never committed.

## Run

```bash
npm start
```

Then open <http://localhost:3000> in your browser.

## Settings

Set these in `.env` (or as environment variables):

| Variable | Default | What it does |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | (required) | Your Claude API key |
| `CLAUDE_MODEL` | `claude-opus-5-5` | Which Claude model to use, for example `claude-sonnet-5-5` for lower cost or `claude-haiku-5-5` for the cheapest and fastest |
| `SYSTEM_PROMPT` | A friendly general assistant | Instructions that shape the bot's personality and focus |
| `PORT` | `3000` | Port the server listens on |

## How it works

1. The browser keeps the conversation in memory and sends the whole history with every new message, so Claude has the context of the chat. Reloading the page or clicking **New chat** starts over.
2. The server calls the Claude API with streaming turned on and forwards each piece of text to the browser as a [Server-Sent Event](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events).
3. When the reply is complete, the server sends Claude's full response back, and the browser adds it to the history for the next turn.

The server asks for `low` effort, which suits casual chat and keeps replies quick and inexpensive. It also turns on the API's server-side fallback, so if the model declines a request it can be retried on another model automatically.

## Ideas for next steps

- Save conversations in a database so they survive a page reload
- Give the bot a persona or a specific job with `SYSTEM_PROMPT`
- Add tools, such as web search, so it can look things up
- Deploy it to a host such as Render, Railway or Fly.io
