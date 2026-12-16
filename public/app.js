// Conversation history, in the shape the Claude API expects.
// It lives only in this tab: reloading the page starts a new chat.
let history = [];
let busy = false;

const messagesEl = document.getElementById("messages");
const emptyEl = document.getElementById("empty");
const form = document.getElementById("composer");
const input = document.getElementById("input");
const sendBtn = document.getElementById("send");
const newChatBtn = document.getElementById("new-chat");

// Escape HTML, then apply a few safe Markdown touches (code and bold).
function render(text) {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return escaped
    .replace(/```[\w-]*\n?([\s\S]*?)```/g, "<pre><code>$1</code></pre>")
    .replace(/`([^`\n]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
}

function addMessage(role, text = "") {
  emptyEl.hidden = true;
  const el = document.createElement("div");
  el.className = `message ${role}`;
  el.innerHTML = render(text);
  messagesEl.appendChild(el);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return el;
}

function setBusy(value) {
  busy = value;
  sendBtn.disabled = value;
  newChatBtn.disabled = value;
}

// Read a Server-Sent Events stream from a fetch response.
async function* readEvents(response) {
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    let split;
    while ((split = buffer.indexOf("\n\n")) !== -1) {
      const chunk = buffer.slice(0, split);
      buffer = buffer.slice(split + 2);
      let event = "message";
      let data = "";
      for (const line of chunk.split("\n")) {
        if (line.startsWith("event: ")) event = line.slice(7);
        else if (line.startsWith("data: ")) data += line.slice(6);
      }
      if (data) yield { event, data: JSON.parse(data) };
    }
  }
}

async function send(text) {
  setBusy(true);
  addMessage("user", text);
  const pending = [...history, { role: "user", content: text }];

  const bubble = addMessage("assistant pending");
  let reply = "";
  let finished = false;

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: pending }),
    });
    if (!response.ok) throw new Error(`Server error (${response.status})`);

    for await (const { event, data } of readEvents(response)) {
      if (event === "text") {
        reply += data.text;
        bubble.innerHTML = render(reply);
        messagesEl.scrollTop = messagesEl.scrollHeight;
      } else if (event === "done") {
        finished = true;
        if (data.stopReason === "refusal") {
          bubble.remove();
          addMessage("error", "Claude declined to answer that. Try rephrasing.");
        } else {
          // Keep the user turn and Claude's full reply in the history.
          history = [...pending, { role: "assistant", content: data.content }];
        }
      } else if (event === "error") {
        throw new Error(data.message);
      }
    }
    if (!finished) throw new Error("The reply was cut off. Please try again.");
  } catch (err) {
    if (!reply) bubble.remove();
    addMessage("error", err.message);
  } finally {
    bubble.classList.remove("pending");
    setBusy(false);
    input.focus();
  }
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text || busy) return;
  input.value = "";
  input.style.height = "auto";
  send(text);
});

// Enter sends; Shift+Enter adds a new line.
input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    form.requestSubmit();
  }
});

// Grow the text box with its content.
input.addEventListener("input", () => {
  input.style.height = "auto";
  input.style.height = `${input.scrollHeight}px`;
});

newChatBtn.addEventListener("click", () => {
  history = [];
  messagesEl.querySelectorAll(".message").forEach((el) => el.remove());
  emptyEl.hidden = false;
  input.focus();
});

input.focus();
