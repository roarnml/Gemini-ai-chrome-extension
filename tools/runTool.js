// tools/runTool.js
/*import { runSummarizer } from "./summarizer.js";
import { runRewriter } from "./rewriter.js";
import { runWriter } from "./writer.js";
import { runProofreader } from "./proofreader.js";
import { runTranslator } from "./translator.js";

export async function runTool(inputText) {
  try {
    const lower = inputText.toLowerCase();

    // Simple intent detection rules
    if (lower.includes("summarize") || lower.includes("summary")) return await runSummarizer(inputText);
    if (lower.includes("rewrite") || lower.includes("paraphrase")) return await runRewriter(inputText);
    if (lower.includes("proofread") || lower.includes("grammar")) return await runProofreader(inputText);
    if (lower.includes("translate") || lower.includes("in french") || lower.includes("in spanish"))
      return await runTranslator(inputText);
    if (lower.includes("write") || lower.includes("create") || lower.includes("draft"))
      return await runWriter(inputText);

    // Default fallback: summarizer
    return await runSummarizer(inputText);

  } catch (error) {
    console.error("❌ runTool error:", error);
    return { tool: "auto", output: `⚠️ Error: ${error.message}` };
  }
}*/


// ======================================================================
// runTool.js — AI Intent Router for Smart Natural Language Understanding
// ======================================================================

import { runTool as manualRunTool } from "./index.js";

// Utility: match user intent keywords to internal tools
const intentMap = [
  {
    tool: "summarizer",
    keywords: ["summarize", "summary", "shorten", "brief", "condense"],
    description: "Summarize long text into key points or a short version."
  },
  {
    tool: "rewriter",
    keywords: ["rewrite", "rephrase", "improve writing", "make it better", "enhance tone"],
    description: "Rewrite text to improve clarity, flow, and readability."
  },
  {
    tool: "proofreader",
    keywords: ["grammar", "proofread", "fix errors", "spelling", "punctuation", "correct mistakes"],
    description: "Check and correct grammar, spelling, and punctuation errors."
  },
  {
    tool: "translator",
    keywords: ["translate", "to french", "to spanish", "to english", "in", "language"],
    description: "Translate text between languages."
  },
  {
    tool: "writer",
    keywords: ["write", "generate", "create", "compose", "draft", "produce"],
    description: "Generate new text content from scratch."
  },
  {
    tool: "promptRefiner",
    keywords: ["refine", "improve prompt", "make better prompt", "enhance prompt"],
    description: "Improve or refine AI prompts for better performance."
  }
];

// Helper: detect user intent
function detectIntent(userText) {
  const lower = userText.toLowerCase();

  // Try to find the best match by keyword frequency
  let bestMatch = null;
  let maxHits = 0;

  for (const item of intentMap) {
    const hits = item.keywords.reduce(
      (count, keyword) => (lower.includes(keyword) ? count + 1 : count),
      0
    );
    if (hits > maxHits) {
      maxHits = hits;
      bestMatch = item.tool;
    }
  }

  // Default to writer if no strong match
  return bestMatch || "writer";
}

// Main runner
export async function runTool(userText) {
  try {
    const tool = detectIntent(userText);
    console.log(`🧩 Detected intent: ${tool}`);

    // Pass text and selected tool to the manual router
    const result = await manualRunTool(tool, userText);

    return {
      success: true,
      tool,
      output: result.output || result,
    };
  } catch (err) {
    console.error("❌ Error in runTool:", err);
    return { success: false, error: err.message };
  }
}
