import express from "express";
import Anthropic from "@anthropic-ai/sdk";

// Load settings from a .env file if there is one (Node 20.12+).
try {
  process.loadEnvFile();
} catch {
  // No .env file: rely on variables already set in the environment.
}

const PORT = Number(process.env.PORT) || 3000;
const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";
const SYSTEM_PROMPT =
  process.env.SYSTEM_PROMPT ||
  "You are a friendly, helpful assistant. Answer clearly and concisely, " +
    "and use Markdown formatting when it makes the answer easier to read.";

if (!process.env.ANTHROPIC_API_KEY) {
  console.warn(
    "Warning: ANTHROPIC_API_KEY is not set. Add it to a .env file " +
      "(see .env.example) or export it before starting the server.",
  );
}

// The SDK reads ANTHROPIC_API_KEY from the environment automatically.
const client = new Anthropic();
const app = express();

app.use(express.json({ limit: "2mb" }));
app.use(express.static("public"));

// Basic shape check on the conversation the browser sends.
function isValidHistory(messages) {
  if (!Array.isArray(messages) || messages.length === 0) return false;
  if (messages.at(-1).role !== "user") return false;
  return messages.every(
    (m) =>
      (m.role === "user" || m.role === "assistant") &&
      (typeof m.content === "string" || Array.isArray(m.content)),
  );
}

// POST /api/chat  { messages: [...] }
// Streams the reply back as Server-Sent Events:
//   event: text   data: {"text": "..."}          (one per chunk of the reply)
//   event: done   data: {"content": [...], ...}  (full assistant turn to store in history)
//   event: error  data: {"message": "..."}
app.post("/api/chat", async (req, res) => {
  const { messages } = req.body ?? {};
  if (!isValidHistory(messages)) {
    return res.status(400).json({ error: "Invalid conversation history." });
  }

  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  const send = (event, data) =>
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  const stream = client.beta.messages.stream({
    model: MODEL,
    max_tokens: 64000,
    system: SYSTEM_PROMPT,
    messages,
    // Casual chat does well at low effort: faster and cheaper replies.
    output_config: { effort: "low" },
    // If the model declines a request, let the API retry on a fallback model.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
  });

  // Stop generating (and billing) if the user closes the tab mid-reply.
  res.on("close", () => {
    if (!res.writableFinished) stream.abort();
  });

  stream.on("text", (text) => send("text", { text }));

  try {
    const message = await stream.finalMessage();
    send("done", {
      // The full content (including thinking blocks) goes back unchanged on
      // the next turn, so the browser keeps it as the assistant message.
      content: message.content,
      stopReason: message.stop_reason,
    });
  } catch (err) {
    if (err instanceof Anthropic.APIUserAbortError) return;
    console.error(err);
    let message = "Something went wrong talking to Claude.";
    if (err instanceof Anthropic.AuthenticationError) {
      message = "The API key is missing or invalid. Check ANTHROPIC_API_KEY.";
    } else if (err instanceof Anthropic.RateLimitError) {
      message = "Rate limit reached. Please wait a moment and try again.";
    } else if (err instanceof Anthropic.APIError) {
      message = `Claude API error: ${err.message}`;
    }
    send("error", { message });
  } finally {
    res.end();
  }
});

app.listen(PORT, () => {
  console.log(`Chat bot running at http://localhost:${PORT} (model: ${MODEL})`);
});
