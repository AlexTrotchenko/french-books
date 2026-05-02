const express = require("express");
const { spawn, execFile } = require("child_process");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const SAY_SCRIPT = path.join(__dirname, "..", "say");
const AUDIO_DIR = path.join(__dirname, "public", "audio");
fs.mkdirSync(AUDIO_DIR, { recursive: true });

// Generate TTS audio
app.post("/api/tts", (req, res) => {
  const { text, language } = req.body;
  const id = crypto.randomBytes(8).toString("hex");
  const filename = `${id}.wav`;
  const outputPath = path.join(AUDIO_DIR, filename);

  const args = [text, "-o", outputPath];
  if (language) {
    args.push("-l", language);
  }

  execFile(SAY_SCRIPT, args, { timeout: 120000 }, (err) => {
    if (err) {
      console.error("TTS error:", err.message);
      return res.status(500).json({ error: err.message });
    }
    res.json({ url: `/audio/${filename}` });
  });
});

// Chat with Claude via `claude -p` (uses Claude Code subscription)
app.post("/api/chat", async (req, res) => {
  const { messages } = req.body;

  const systemPrompt = "You are a French language tutor helping a user read French books. When the user sends you French text, respond with: 1) English Translation, 2) IPA Transcription, 3) Phrase Breakdown explaining interesting phrases, idioms, grammar, vocabulary. Keep explanations clear and concise. If the user asks follow-up questions, answer helpfully. Format in markdown.";

  // Build the prompt from message history
  const lastUserMsg = messages.filter((m) => m.role === "user").pop();
  const userText = lastUserMsg?.text || lastUserMsg?.content || "";

  let contextPrompt = "";
  if (messages.length > 1) {
    const history = messages.slice(0, -1);
    contextPrompt = history
      .map((m) => {
        const role = m.role === "user" ? "User" : "Assistant";
        return `${role}: ${m.text || m.content}`;
      })
      .join("\n\n");
    contextPrompt += "\n\nUser: " + userText;
  } else {
    contextPrompt = userText;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  try {
    console.log("Spawning claude with prompt:", contextPrompt.slice(0, 100));
    const claude = spawn("/opt/homebrew/bin/claude", [
      "-p",
      "--model", "sonnet",
      "--system-prompt", systemPrompt,
      contextPrompt,
    ]);

    claude.stdout.on("data", (chunk) => {
      console.log("claude stdout chunk:", chunk.toString().slice(0, 100));
      const text = chunk.toString();
      if (text) {
        res.write(`data: ${JSON.stringify({ text })}\n\n`);
      }
    });

    claude.stderr.on("data", (chunk) => {
      console.error("claude stderr:", chunk.toString());
    });

    let finished = false;

    claude.on("close", (code) => {
      finished = true;
      if (code !== 0 && code !== null) {
        console.error(`claude exited with code ${code}`);
      }
      res.write("data: [DONE]\n\n");
      res.end();
    });

    claude.on("error", (err) => {
      finished = true;
      console.error("Claude spawn error:", err.message);
      res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
      res.end();
    });

    req.on("close", () => {
      if (!finished) claude.kill();
    });
  } catch (err) {
    console.error("Chat error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

const PORT = 3333;
app.listen(PORT, () => {
  console.log(`French Reader running at http://localhost:${PORT}`);
});
