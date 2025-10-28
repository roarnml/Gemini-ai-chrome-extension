// tools/writer.js
// Handles content generation using Gemini Writer API.

export async function runWriter(inputText) {
  try {
    if (!inputText || inputText.trim() === "") {
      throw new Error("Input text cannot be empty.");
    }

    console.log("📝 Running Gemini Writer on:", inputText.slice(0, 80) + "...");

    // Access API key from manifest (stored in ai_service_tokens)
    const manifest = chrome.runtime.getManifest();
    const apiKey = manifest?.ai_service_tokens?.writer;

    if (!apiKey) {
      throw new Error("Writer API key not found in manifest.json");
    }

    const url =
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent";

    const payload = {
      contents: [
        {
          parts: [{ text: `Write something creative, clear, and professional based on:\n${inputText}` }],
        },
      ],
      generationConfig: {
        temperature: 0.8,
        maxOutputTokens: 500,
      },
    };

    const response = await fetch(`${url}?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("❌ Gemini Writer API failed:", errorText);
      throw new Error(`Gemini API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    const output =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      "⚠️ No response generated.";

    console.log("✅ Gemini Writer output received.");
    return { tool: "writer", output };

  } catch (error) {
    console.error("❌ runWriter error:", error);
    return { tool: "writer", output: `Error: ${error.message}` };
  }
}
