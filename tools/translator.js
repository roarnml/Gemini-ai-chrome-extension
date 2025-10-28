// tools/translator.js
// Translates text between languages using Gemini API.
// Supports tone preservation, context, and automatic language detection.

import { runLanguageDetect } from "./languageDetector.js";

export async function runTranslator(input, targetLang = "en") {
  try {
    if (!input || input.trim() === "") {
      throw new Error("Input text cannot be empty.");
    }

    console.log(`🌐 Running Gemini Translator to ${targetLang}:`, input.slice(0, 80) + "...");

    // Detect input language
    const { detectedLang } = await runLanguageDetect(input);
    console.log(`Detected source language: ${detectedLang}`);

    // Load API key from chrome.storage.local
    const { geminiApiKey: apiKey } = await chrome.storage.local.get("geminiApiKey");
    if (!apiKey) throw new Error("Translator API key not found in chrome.storage.local");

    const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent";

    const payload = {
      contents: [
        {
          parts: [
            {
              text: `You are a professional translator. 
Translate the following text from ${detectedLang} into ${targetLang}.
Preserve the tone, intent, and clarity of the original message.

Text:
${input}`,
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 500,
      },
    };

    const response = await fetch(`${url}?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("❌ Translator API error:", errText);
      throw new Error(`Gemini API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    const rawOutput = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "⚠️ No translation returned.";

    return {
      tool: "translator",
      output: rawOutput,
      original: input,
      detectedLang,
      targetLang,
      rawOutput,
      timestamp: new Date().toISOString(),
    };

  } catch (error) {
    console.error("❌ runTranslator error:", error);
    return {
      tool: "translator",
      output: input,
      detectedLang: null,
      targetLang,
      rawOutput: `⚠️ ${error.message}`,
      timestamp: new Date().toISOString(),
    };
  }
}
