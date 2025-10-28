// tools/languageDetector.js
// Detects the language of a given text using Gemini API.
// Returns ISO language code and human-readable name.

export async function runLanguageDetect(input) {
  try {
    if (!input || input.trim() === "") {
      throw new Error("Input text cannot be empty.");
    }

    console.log("🧭 Running language detection on:", input.slice(0, 80) + "...");

    // Load API key from manifest.json
    const manifest = chrome.runtime.getManifest();
    const apiKey = manifest?.ai_service_tokens?.promptRefiner || 
                   manifest?.ai_service_tokens?.translator; // fallback

    if (!apiKey) {
      throw new Error("Language Detector API key not found in manifest.json");
    }

    const url =
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent";

    const prompt = `
You are a language identification expert.
Given the text below, identify the language name and its ISO 639-1 code.
Respond in JSON only, like this:
{"language": "French", "code": "fr"}

Text:
${input}
`;

    const response = await fetch(`${url}?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0,
          maxOutputTokens: 100,
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("❌ Language Detector API error:", errText);
      throw new Error(`Gemini API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    const textResponse =
      data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";

    // Try to parse JSON response
    let detectedLang = "unknown";
    let code = "xx";

    try {
      const parsed = JSON.parse(textResponse);
      detectedLang = parsed.language || "unknown";
      code = parsed.code || "xx";
    } catch (parseErr) {
      console.warn("⚠️ Could not parse language detection response:", textResponse);
      // fallback attempt: extract from text manually
      const match = textResponse.match(/"language":\s*"([^"]+)"/);
      if (match) detectedLang = match[1];
    }

    console.log(`✅ Detected Language: ${detectedLang} (${code})`);
    return { tool: "languageDetector", detectedLang, code };

  } catch (error) {
    console.error("❌ runLanguageDetect error:", error);
    return { tool: "languageDetector", detectedLang: "unknown", code: "xx" };
  }
}
