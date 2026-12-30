import { GameMode, IntimacyLevel, Category, Prompt } from "../types/game";
import { getFilteredPrompts } from "./prompts";
import { requestCustomPrompt } from "./api";

/**
 * Static prompts first for instant/offline play; custom prompts come from the
 * server (/api/prompt) so no API key ever reaches the browser.
 */
export async function generatePrompt(
  mode: GameMode,
  intimacyLevel: IntimacyLevel,
  categories: Category[],
  type: 'truth' | 'dare',
  excludeTexts: string[] = []
): Promise<Prompt> {
  const staticMatches = getFilteredPrompts(mode, intimacyLevel, categories, type, excludeTexts);
  const pickStatic = (pool: Prompt[]) => ({
    ...pool[Math.floor(Math.random() * pool.length)],
    id: 'static-' + Math.random().toString(36).slice(2, 11),
  });

  // Mostly static for speed/variety; sometimes ask the server for a custom one.
  if (staticMatches.length > 0 && Math.random() < 0.7) {
    return pickStatic(staticMatches);
  }

  try {
    return await requestCustomPrompt({ mode, intimacyLevel, categories, type, excludeTexts });
  } catch {
    const pool = staticMatches.length > 0
      ? staticMatches
      : getFilteredPrompts(mode, intimacyLevel, ['funny'], type, excludeTexts);
    if (pool.length > 0) return pickStatic(pool);
    return {
      id: 'fallback-' + Math.random().toString(36).slice(2, 11),
      text: "Tell a secret you've never told anyone.",
      type,
      category: categories[0] || 'funny',
      minIntimacy: intimacyLevel,
      mode: [mode],
    };
  }
}
