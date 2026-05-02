import express from "express";
import { execFile } from "child_process";
import { promisify } from "util";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { fileURLToPath } from "url";

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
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

const SYSTEM_PROMPT = "You are a French language tutor helping a user read French books. When the user sends you French text, respond with: 1) English Translation, 2) IPA Transcription, 3) Phrase Breakdown explaining interesting phrases, idioms, grammar, vocabulary. Keep explanations clear and concise. If the user asks follow-up questions, answer helpfully. Format in markdown.";

// Chat with Claude via `claude -p` (uses Claude Code subscription)
app.post("/api/chat", async (req, res) => {
  const { messages } = req.body;

  const lastUserMsg = messages.filter((m) => m.role === "user").pop();
  const userText = lastUserMsg?.text || lastUserMsg?.content || "";

  let prompt = "";
  if (messages.length > 1) {
    const history = messages.slice(0, -1);
    prompt = history
      .map((m) => {
        const role = m.role === "user" ? "User" : "Assistant";
        return `${role}: ${m.text || m.content}`;
      })
      .join("\n\n");
    prompt += "\n\nUser: " + userText;
  } else {
    prompt = userText;
  }

  try {
    const { stdout } = await execFileAsync(
      "/opt/homebrew/bin/claude",
      ["-p", "--model", "sonnet", "--system-prompt", SYSTEM_PROMPT, prompt],
      { timeout: 60000, maxBuffer: 1024 * 1024 }
    );

    res.json({ text: stdout });
  } catch (err) {
    console.error("Chat error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

const PORT = 3333;
app.listen(PORT, () => {
  console.log(`French Reader running at http://localhost:${PORT}`);
});
