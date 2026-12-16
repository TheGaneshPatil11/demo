import express from "express";
import { GoogleGenAI, ApiError } from "@google/genai";

// Load settings from a .env file if there is one (Node 20.12+).
try {
  process.loadEnvFile();
} catch {
  // No .env file: rely on variables already set in the environment.
}

const PORT = Number(process.env.PORT) || 3000;
const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const SYSTEM_PROMPT =
  process.env.SYSTEM_PROMPT ||
  "You are a friendly, helpful assistant. Answer clearly and concisely, " +
    "and use Markdown formatting when it makes the answer easier to read.";

if (!process.env.GEMINI_API_KEY) {
  console.warn(
    "Warning: GEMINI_API_KEY is not set. Add it to your .env file " +
      "(see .env.example and the README) before chatting.",
  );
}

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const app = express();

app.use(express.json({ limit: "2mb" }));
app.use(express.static("public"));

// Basic shape check on the conversation the browser sends.
// Each turn looks like { role: "user" | "model", parts: [{ text: "..." }, ...] }.
function isValidHistory(contents) {
  if (!Array.isArray(contents) || contents.length === 0) return false;
  if (contents.at(-1).role !== "user") return false;
  return contents.every(
    (c) => (c.role === "user" || c.role === "model") && Array.isArray(c.parts),
  );
}

// POST /api/chat  { contents: [...] }
// Streams the reply back as Server-Sent Events:
//   event: text   data: {"text": "..."}       (one per chunk of the reply)
//   event: done   data: {"parts": [...]}      (full model turn to store in history)
//   event: error  data: {"message": "..."}
app.post("/api/chat", async (req, res) => {
  const { contents } = req.body ?? {};
  if (!isValidHistory(contents)) {
    return res.status(400).json({ error: "Invalid conversation history." });
  }

  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  const send = (event, data) =>
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  // Stop generating if the user closes the tab mid-reply.
  const controller = new AbortController();
  res.on("close", () => {
    if (!res.writableFinished) controller.abort();
  });

  try {
    const stream = await ai.models.generateContentStream({
      model: MODEL,
      contents,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        abortSignal: controller.signal,
      },
    });

    // Keep every part of the reply (including any thought signatures) so the
    // browser can send the full turn back next time.
    const parts = [];
    let finishReason;
    for await (const chunk of stream) {
      const candidate = chunk.candidates?.[0];
      parts.push(...(candidate?.content?.parts ?? []));
      finishReason = candidate?.finishReason ?? finishReason;
      if (chunk.text) send("text", { text: chunk.text });
    }
    send("done", { parts, finishReason });
  } catch (err) {
    if (controller.signal.aborted) return;
    console.error(err);
    let message = "Something went wrong talking to Gemini.";
    if (err instanceof ApiError) {
      if (err.status === 400 || err.status === 401 || err.status === 403) {
        message =
          "Gemini rejected the request. Check that GEMINI_API_KEY in .env is correct.";
      } else if (err.status === 429) {
        message =
          "Free-tier limit reached. Wait a minute (or until tomorrow) and try again.";
      } else {
        message = `Gemini API error (${err.status}): ${err.message}`;
      }
    }
    send("error", { message });
  } finally {
    res.end();
  }
});

app.listen(PORT, () => {
  console.log(`Chat bot running at http://localhost:${PORT} (model: ${MODEL})`);
});
