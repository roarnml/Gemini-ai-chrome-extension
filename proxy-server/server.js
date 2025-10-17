/*// proxy-server/server.js
import express from "express";
import fetch from "node-fetch";
import cors from "cors";
import dotenv from "dotenv";
import rateLimit from "express-rate-limit";
import morgan from "morgan";
dotenv.config();

// ─────────────────────────────
// 🔧 Setup
// ─────────────────────────────
const app = express();
app.use(cors());
app.use(express.json({ limit: "8mb" }));
app.use(morgan("dev"));

// Rate limiting: 20 req/min per IP
const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: { error: "Too many requests, please try again later." },
});
app.use(limiter);

const PORT = process.env.PORT || 8080;
const GEMINI_KEY = process.env.GEMINI_API_KEY || "";
const OPENAI_KEY = process.env.OPENAI_API_KEY || "";
const DEFAULT_PROVIDER = process.env.DEFAULT_PROVIDER || "gemini";

// ─────────────────────────────
// 🧩 Utility helpers
// ─────────────────────────────
function safeJson(res, code, obj) {
  res.status(code).json(obj);
}

function chooseProvider(options = {}) {
  let p = options.provider || DEFAULT_PROVIDER;
  if (p === "gemini" && !GEMINI_KEY && OPENAI_KEY) p = "openai";
  if (p === "openai" && !OPENAI_KEY && GEMINI_KEY) p = "gemini";
  return p;
}

function chunkText(text, maxChars = 2000) {
  const chunks = [];
  let i = 0;
  while (i < text.length) {
    let part = text.slice(i, i + maxChars);
    const lastNl = Math.max(part.lastIndexOf("\n"), part.lastIndexOf(" "));
    if (lastNl > Math.floor(maxChars * 0.6)) {
      part = text.slice(i, i + lastNl);
      i += lastNl;
    } else {
      i += part.length;
    }
    chunks.push(part.trim());
    while (text[i] && /\s/.test(text[i])) i++;
  }
  return chunks;
}

// ─────────────────────────────
// 🔗 API helpers for Gemini/OpenAI
// ─────────────────────────────
async function callGemini(prompt, model = "gemini-2.0-flash") {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_KEY}`;
  const body = { contents: [{ parts: [{ text: prompt }] }] };
  const r = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return r.json();
}

async function callOpenAI(prompt, stream = false) {
  const endpoint = "https://api.openai.com/v1/chat/completions";
  const body = {
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: "You are an expert research assistant." },
      { role: "user", content: prompt },
    ],
    max_tokens: 800,
    stream,
  };

  const r = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_KEY}`,
    },
    body: JSON.stringify(body),
  });
  return r;
}

// ─────────────────────────────
// 🧠 Base route
// ─────────────────────────────
app.get("/", (req, res) => res.send("✅ Gemini Proxy is running."));

// ─────────────────────────────
// ⚡ Core Route — streaming + non-streaming modes
// ─────────────────────────────
app.post("/api/:mode", async (req, res) => {
  const { mode } = req.params;
  const { text = "", options = {} } = req.body;
  const provider = chooseProvider(options);
  const stream = options.stream === true;

  try {
    // ──────────── STREAMING (OpenAI only)
    if (provider === "openai" && stream) {
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const system = "You are an expert assistant for research tasks.";
      let userMsg = text;
      if (mode === "rewrite") userMsg = `Rewrite for clarity and originality:\n${text}`;
      else if (mode === "summarize") userMsg = `Summarize concisely:\n${text}`;
      else if (mode === "translate") userMsg = `Translate to ${options.language || "English"}:\n${text}`;
      else if (mode === "code") userMsg = `Provide or explain code:\n${text}`;
      else if (mode === "check") userMsg = `Check if text seems AI-generated:\n${text}`;

      const r = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${OPENAI_KEY}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          stream: true,
          messages: [
            { role: "system", content: system },
            { role: "user", content: userMsg },
          ],
        }),
      });

      for await (const chunk of r.body) {
        res.write(chunk);
      }
      res.end();
      return;
    }

    // ──────────── NON-STREAMING (Gemini or OpenAI)
    const chunks = text.length > 2500 ? chunkText(text, 1800) : [text];

    // GEMINI
    if (provider === "gemini") {
      if (mode === "summarize") {
        const partials = [];
        for (const c of chunks) {
          const r = await callGemini(
            `Summarize this passage concisely (tone: ${options.tone || "neutral"}, length: ${options.length || "short"}):\n\n${c}`
          );
          partials.push(r?.candidates?.[0]?.content?.parts?.[0]?.text || "");
        }
        const finalPrompt = `Combine these summaries into one cohesive summary:\n${partials.join("\n\n---\n\n")}`;
        const finalResp = await callGemini(finalPrompt);
        return safeJson(res, 200, {
          summary:
            finalResp?.candidates?.[0]?.content?.parts?.[0]?.text ||
            partials.join("\n\n"),
        });
      }

      // Rewrite / Translate / Code / Check
      const prompts = {
        rewrite: `Rewrite to avoid plagiarism, improve clarity:\n\n${text}`,
        translate: `Translate to ${options.language || "English"}:\n\n${text}`,
        code: `Generate or explain code for:\n${text}`,
        check: `Detect AI writing likelihood and humanizing suggestions:\n\n${text}`,
      };
      const prompt = prompts[mode] || text;
      const r = await callGemini(prompt);
      return safeJson(res, 200, r);
    }

    // OPENAI fallback
    const promptMap = {
      summarize: `Summarize concisely:\n${text}`,
      rewrite: `Rewrite for clarity and originality:\n${text}`,
      translate: `Translate to ${options.language || "English"}:\n${text}`,
      code: `Provide or explain code:\n${text}`,
      check: `Detect AI writing likelihood and suggest edits:\n${text}`,
    };
    const prompt = promptMap[mode] || text;

    const r = await callOpenAI(prompt);
    const j = await r.json();
    return safeJson(res, 200, j);
  } catch (err) {
    console.error("Proxy error:", err);
    return safeJson(res, 500, { error: String(err) });
  }
});

// ─────────────────────────────
// 🖼️ Image generation
// ─────────────────────────────
app.post("/api/image", async (req, res) => {
  const { prompt = "", options = {} } = req.body;
  const provider = chooseProvider(options);

  try {
    if (provider === "gemini") {
      const model = "gemini-2.0-flash";
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_KEY}`;
      const r = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      });
      const json = await r.json();
      return safeJson(res, 200, json);
    } else {
      const r = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${OPENAI_KEY}`,
        },
        body: JSON.stringify({
          model: "gpt-image-1",
          prompt,
          size: options.size || "1024x1024",
        }),
      });
      const j = await r.json();
      return safeJson(res, 200, j);
    }
  } catch (err) {
    console.error("Image proxy error:", err);
    return safeJson(res, 500, { error: String(err) });
  }
});

// ─────────────────────────────
// 🚀 Start Server
// ─────────────────────────────
app.listen(PORT, () =>
  console.log(`⚡ Gemini Proxy running on http://localhost:${PORT}`)
);
*/

// server.js
import express from "express";
import fetch from "node-fetch";
import cors from "cors";
import dotenv from "dotenv";
import rateLimit from "express-rate-limit";
import morgan from "morgan";
dotenv.config();

const app = express();
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(morgan("tiny"));

const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: { error: "Too many requests, slow your roll 😅" },
});
app.use(limiter);

// 🧩 ENV VARS
const {
  PORT = 8080,
  GEMINI_API_KEY,
  OPENAI_API_KEY,
  WRITER_API_KEY,
  REWRITER_API_KEY,
  PROOF_API_KEY,
  PROMPT_API_KEY,
} = process.env;

// ─────────────────────────────
// Utility helpers
// ─────────────────────────────
const safeJson = (res, code, data) => res.status(code).json(data);

const callGemini = async (prompt, model = "gemini-2.0-flash") => {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`;
  const body = { contents: [{ parts: [{ text: prompt }] }] };
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return res.json();
};

const callWriterAPI = async (prompt, apiKey) => {
  const endpoint = "https://api.ai21.com/studio/v1/complete"; // Example; replace with your actual
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      prompt,
      temperature: 0.7,
      maxTokens: 500,
    }),
  });
  return res.json();
};

// ─────────────────────────────
// Core routes per function
// ─────────────────────────────

// ✍️ WRITER
app.post("/api/write", async (req, res) => {
  const { text, style = "informative" } = req.body;
  try {
    const r = await callWriterAPI(`Write a ${style} version of: ${text}`, WRITER_API_KEY);
    safeJson(res, 200, { result: r });
  } catch (err) {
    console.error("Writer error:", err);
    const fallback = await callGemini(`Write something similar: ${text}`);
    safeJson(res, 200, { fallback });
  }
});

// 🔁 REWRITER
app.post("/api/rewrite", async (req, res) => {
  const { text, tone = "neutral" } = req.body;
  try {
    const r = await callWriterAPI(`Rewrite in a ${tone} tone:\n${text}`, REWRITER_API_KEY);
    safeJson(res, 200, { result: r });
  } catch (err) {
    console.error("Rewriter error:", err);
    const fallback = await callGemini(`Rewrite for clarity:\n${text}`);
    safeJson(res, 200, { fallback });
  }
});

// 🧹 PROOFREADER
app.post("/api/proofread", async (req, res) => {
  const { text } = req.body;
  try {
    const r = await callWriterAPI(`Proofread and correct grammar:\n${text}`, PROOF_API_KEY);
    safeJson(res, 200, { result: r });
  } catch (err) {
    console.error("Proofreader error:", err);
    const fallback = await callGemini(`Proofread and fix grammar:\n${text}`);
    safeJson(res, 200, { fallback });
  }
});

// 🪄 PROMPTER
app.post("/api/prompt", async (req, res) => {
  const { instruction, context = "" } = req.body;
  try {
    const r = await callWriterAPI(`Follow this instruction: ${instruction}\nContext: ${context}`, PROMPT_API_KEY);
    safeJson(res, 200, { result: r });
  } catch (err) {
    console.error("Prompt API error:", err);
    const fallback = await callGemini(`Execute this instruction:\n${instruction}\n${context}`);
    safeJson(res, 200, { fallback });
  }
});

// 🌈 FALLBACK GEMINI/OPENAI FOR EVERYTHING ELSE
app.post("/api/generate", async (req, res) => {
  const { text, provider = "gemini" } = req.body;
  try {
    const r =
      provider === "gemini"
        ? await callGemini(text)
        : await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${OPENAI_API_KEY}`,
            },
            body: JSON.stringify({
              model: "gpt-4o-mini",
              messages: [
                { role: "system", content: "Be concise and accurate." },
                { role: "user", content: text },
              ],
            }),
          }).then((r) => r.json());
    safeJson(res, 200, { result: r });
  } catch (err) {
    safeJson(res, 500, { error: String(err) });
  }
});

// 🏁 Root
app.get("/", (_, res) => res.send("🚀 Multi-AI Proxy running and vibing."));

app.listen(PORT, () =>
  console.log(`⚡ Server online → http://localhost:${PORT}`)
);
