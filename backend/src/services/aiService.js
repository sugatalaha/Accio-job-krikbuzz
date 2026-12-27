import { GoogleGenAI } from "@google/genai";

const client = process.env.AI_API_KEY
  ? new GoogleGenAI({ apiKey: process.env.AI_API_KEY })
  : null;

const COOLDOWN_MS = 15 * 60 * 1000;
let cooldownUntil = 0;

function isQuotaError(error) {
  const msg = String(error?.message || "");
  return (
    error?.status === 429 ||
    msg.includes("429") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.toLowerCase().includes("quota")
  );
}

/**
 * Calls Gemini with a shared client and automatic 429 quota cooldown.
 * Returns trimmed plain text or null when AI is unavailable/throttled.
 */
export async function askGemini({ systemInstruction, prompt, maxOutputTokens = 120 }) {
  if (!client || Date.now() < cooldownUntil) return null;

  try {
    const response = await client.models.generateContent({
      model: process.env.AI_MODEL || "gemini-3.8-flash",
      contents: prompt,
      config: {
        systemInstruction,
        maxOutputTokens,
      },
    });
    return response.text?.trim().replace(/\s+/g, " ") || null;
  } catch (error) {
    if (isQuotaError(error)) {
      cooldownUntil = Date.now() + COOLDOWN_MS;
      console.warn("Gemini quota reached; pausing AI calls for 15 minutes.");
      return null;
    }
    throw error;
  }
}
