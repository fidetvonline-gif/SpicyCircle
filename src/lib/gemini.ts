import { GoogleGenAI, Type } from "@google/genai";
import { GameMode, IntimacyLevel, Category, Prompt } from "../types/game";
import { getFilteredPrompts } from "./prompts";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function generatePrompt(
  mode: GameMode,
  intimacyLevel: IntimacyLevel,
  categories: Category[],
  type: 'truth' | 'dare',
  excludeTexts: string[] = []
): Promise<Prompt> {
  // 1. Try to get a matching static prompt first for instant response/offline support
  const staticMatches = getFilteredPrompts(mode, intimacyLevel, categories, type, excludeTexts);
  
  // 20% chance to use a static prompt even if AI is available, for variety and speed
  // Or 100% if no API key
  const useStatic = !process.env.GEMINI_API_KEY || 
                    process.env.GEMINI_API_KEY === "MY_GEMINI_API_KEY" || 
                    (staticMatches.length > 0 && Math.random() < 0.3);

  if (useStatic && staticMatches.length > 0) {
    const randomPrompt = staticMatches[Math.floor(Math.random() * staticMatches.length)];
    return {
      ...randomPrompt,
      id: 'static-' + Math.random().toString(36).substr(2, 9),
    };
  }

  // 2. Fallback to AI if no static matches or random choice selected AI
  try {
    const promptText = `
      Generate a single ${type} for a game called "SpicyCircle".
      Mode: ${mode}
      Intimacy Level: ${intimacyLevel} (1: Chill, 2: Medium, 3: Spicy)
      Categories: ${categories.join(', ')}
      
      Avoid these specific questions (DO NOT REPEAT THEM):
      ${excludeTexts.slice(-10).join('\n')}

      Guidelines:
      - For Group Mode: Funny chaos, embarrassing, social pressure, mildly risky.
      - For 1-on-1 Mode: Flirty, deep, emotional, provocative.
      - Intimacy Level 3 (Spicy) should be BOLD, HOT, and DARING. For 1-on-1, it can be very flirty and suggestive.
      - Keep it engaging, fun, and creative.
      - Do not repeat common tropes.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: promptText,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            text: { type: Type.STRING },
            category: { type: Type.STRING, enum: ['flirty', 'spicy', 'embarrassing', 'deep', 'funny', 'romantic'] },
          },
          required: ["text", "category"],
        },
      },
    });

    if (!response || !response.text) {
      throw new Error('Empty response from Gemini');
    }

    const result = JSON.parse(response.text || "{}");

    return {
      id: Math.random().toString(36).substr(2, 9),
      text: result.text || "No prompt generated.",
      type,
      category: result.category as Category,
      minIntimacy: intimacyLevel,
      mode: [mode],
    };
  } catch (error: any) {
    console.error('Gemini API error:', error);
    const errorMessage = error?.message || String(error);
    
    if (errorMessage.includes('fetch')) {
      console.warn('Network error detected in Gemini call. Falling back to static prompts.');
    }

    // Final fallback to any static prompt if specific filters failed
    const anyStatic = staticMatches.length > 0 ? staticMatches : getFilteredPrompts(mode, intimacyLevel, ['funny'], type, excludeTexts);
    const randomPrompt = anyStatic[Math.floor(Math.random() * anyStatic.length)];
    
    return {
      id: 'error-fallback-' + Math.random().toString(36).substr(2, 9),
      text: randomPrompt?.text || "Tell a secret you've never told anyone.",
      type,
      category: randomPrompt?.category || 'funny',
      minIntimacy: intimacyLevel,
      mode: [mode],
    };
  }
}

