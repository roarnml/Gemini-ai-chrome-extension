// tools/index.js
// Central controller for all AI tools (writer, rewriter, summarizer, proofreader, etc.)

import { runWriter } from "./writer.js";
import { runRewriter } from "./rewriter.js";
import { runSummarizer } from "./summarizer.js";
import { runProofreader } from "./proofreader.js";

export async function runTool(toolName, inputText, options = {}) {
  try {
    console.log(`🚀 Executing tool: ${toolName}`);

    switch (toolName) {
      case "writer":
        return await runWriter(inputText);
      case "rewriter":
        return await runRewriter(inputText);
      case "summarizer":
        return await runSummarizer(inputText, options.style || "bullet");
      case "proofreader":
        return await runProofreader(inputText);
      default:
        throw new Error(`Unknown tool: ${toolName}`);
    }

  } catch (error) {
    console.error("❌ runTool error:", error);
    return { tool: toolName, output: `Error: ${error.message}` };
  }
}

// Export individual tools too (for direct imports)
export {
  runWriter,
  runRewriter,
  runSummarizer,
  runProofreader
};

export default { runTool };
