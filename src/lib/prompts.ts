import { Category, GameMode, IntimacyLevel, Prompt } from "../types/game";

export const STATIC_PROMPTS: Prompt[] = [
  // --- GENERAL TRUTHS (Level 1-2) ---
  { id: "t1", text: "What's your biggest fear?", type: "truth", category: "deep", minIntimacy: 1, mode: ["group", "one-on-one"] },
  { id: "t2", text: "What's the strangest thing you've ever eaten?", type: "truth", category: "funny", minIntimacy: 1, mode: ["group", "one-on-one"] },
  { id: "t3", text: "Who was your first celebrity crush?", type: "truth", category: "flirty", minIntimacy: 1, mode: ["group", "one-on-one"] },
  { id: "t4", text: "What's your biggest insecurity?", type: "truth", category: "deep", minIntimacy: 2, mode: ["group", "one-on-one"] },
  { id: "t5", text: "What's your worst habit?", type: "truth", category: "embarrassing", minIntimacy: 1, mode: ["group", "one-on-one"] },
  { id: "t6", text: "Have you ever lied to get out of a bad date?", type: "truth", category: "funny", minIntimacy: 1, mode: ["group", "one-on-one"] },
  { id: "t9", text: "What's the biggest misconception about you?", type: "truth", category: "deep", minIntimacy: 2, mode: ["group", "one-on-one"] },
  { id: "t13", text: "Do you still have feelings for any of your exes?", type: "truth", category: "deep", minIntimacy: 2, mode: ["one-on-one"] },
  { id: "t19", text: "Why did your last relationship break down?", type: "truth", category: "deep", minIntimacy: 2, mode: ["one-on-one"] },
  { id: "t21", text: "What is the biggest lie you've ever told?", type: "truth", category: "embarrassing", minIntimacy: 2, mode: ["group", "one-on-one"] },
  { id: "t31", text: "Have you ever had a one-night stand?", type: "truth", category: "spicy", minIntimacy: 2, mode: ["group", "one-on-one"] },
  { id: "t35", text: "What's your biggest turn-on?", type: "truth", category: "spicy", minIntimacy: 2, mode: ["one-on-one"] },
  { id: "t43", text: "Where's the weirdest place you've had sex?", type: "truth", category: "spicy", minIntimacy: 3, mode: ["group", "one-on-one"] },
  { id: "t45", text: "When was your first time?", type: "truth", category: "spicy", minIntimacy: 2, mode: ["one-on-one"] },
  { id: "t55", text: "What's your biggest fantasy?", type: "truth", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
  { id: "t64", text: "What do you secretly worry people judge you for?", type: "truth", category: "deep", minIntimacy: 2, mode: ["group", "one-on-one"] },
  { id: "t71", text: "What's something no one knows about you?", type: "truth", category: "deep", minIntimacy: 2, mode: ["group", "one-on-one"] },
  { id: "t78", text: "If you had to kiss one person in this room, who would it be?", type: "truth", category: "flirty", minIntimacy: 2, mode: ["group"] },
  { id: "t85", text: "What's the most salacious photo in your phone?", type: "truth", category: "spicy", minIntimacy: 3, mode: ["group", "one-on-one"] },
  { id: "t94", text: "What was your first kiss like?", type: "truth", category: "romantic", minIntimacy: 1, mode: ["one-on-one"] },
  { id: "t98", text: "Would you go to a nudist beach?", type: "truth", category: "spicy", minIntimacy: 2, mode: ["group", "one-on-one"] },

  // --- GENERAL DARES (Level 1-2) ---
  { id: "d101", text: "Switch clothes with another player for the rest of the game.", type: "dare", category: "funny", minIntimacy: 2, mode: ["group"] },
  { id: "d102", text: "Read the last text message you sent out loud.", type: "dare", category: "embarrassing", minIntimacy: 1, mode: ["group", "one-on-one"] },
  { id: "d106", text: "Let another player post any photo they want to your Instagram story.", type: "dare", category: "funny", minIntimacy: 2, mode: ["group"] },
  { id: "d112", text: "Talk in an accent for one round.", type: "dare", category: "funny", minIntimacy: 1, mode: ["group", "one-on-one"] },
  { id: "d116", text: "Give a kissing demonstration with a pillow.", type: "dare", category: "funny", minIntimacy: 1, mode: ["group", "one-on-one"] },
  { id: "d126", text: "Flirt badly with another player for one round.", type: "dare", category: "flirty", minIntimacy: 1, mode: ["group"] },
  { id: "d135", text: "Give one other player a back massage.", type: "dare", category: "romantic", minIntimacy: 2, mode: ["group", "one-on-one"] },
  { id: "d154", text: "Show the most embarrassing photo on your phone.", type: "dare", category: "embarrassing", minIntimacy: 2, mode: ["group", "one-on-one"] },
  { id: "d156", text: "Do your best sexy crawl.", type: "dare", category: "spicy", minIntimacy: 2, mode: ["group", "one-on-one"] },
  { id: "d163", text: "Show us your screen time report.", type: "dare", category: "funny", minIntimacy: 1, mode: ["group", "one-on-one"] },
  { id: "d165", text: "Read out the last 10 things on your search history.", type: "dare", category: "embarrassing", minIntimacy: 2, mode: ["group", "one-on-one"] },
  { id: "d174", text: "Smell another player’s armpit.", type: "dare", category: "funny", minIntimacy: 2, mode: ["group"] },
  { id: "d183", text: "Let another player draw a tattoo on you in permanent marker.", type: "dare", category: "funny", minIntimacy: 2, mode: ["group"] },
  { id: "d197", text: "Say something dirty to the person on your left.", type: "dare", category: "spicy", minIntimacy: 3, mode: ["group"] },

  // --- SPICY / 1-on-1 SPECIFIC (Level 3) ---
  { id: "s11", text: "Have u or do u masturbate?", type: "truth", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
  { id: "s15", text: "Do you watch porn?", type: "truth", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
  { id: "s17", text: "Ever been fucked hard nd u cried?", type: "truth", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
  { id: "s20", text: "Ur most enjoyable sex, tel me abt it in details", type: "truth", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
  { id: "s23", text: "Will u kiss me?", type: "truth", category: "flirty", minIntimacy: 2, mode: ["one-on-one"] },
  { id: "s28", text: "Do u love bj?", type: "truth", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
  { id: "s33", text: "Wanna fuck me?", type: "truth", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
  { id: "s37", text: "Do your 3 favourite sex position on me", type: "dare", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
  { id: "s38", text: "Send me ur nude pics or porn videos", type: "dare", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
  { id: "s47", text: "Promise to watch porn wit me or gv me a Bj", type: "dare", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
  { id: "s48", text: "Will u let me finger u or stroke ur dick?", type: "dare", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
  { id: "s56", text: "Last sex", type: "truth", category: "spicy", minIntimacy: 2, mode: ["one-on-one"] },
  { id: "s61", text: "If u see me naked, wat will u do", type: "truth", category: "spicy", minIntimacy: 2, mode: ["one-on-one"] },
  { id: "s71_v", text: "Send a vn of you moaning really hot", type: "dare", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
  { id: "s76", text: "Wil you let me touch you?", type: "truth", category: "flirty", minIntimacy: 2, mode: ["one-on-one"] },
  { id: "s81", text: "What gets u wet", type: "truth", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
  { id: "s87", text: "Favorite sex position", type: "truth", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
  { id: "s91", text: "Send me two of your sexiest pics", type: "dare", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
  { id: "s107", text: "Watch me masturbate or wank in vc", type: "dare", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
  { id: "s205", text: "Condoms or raw", type: "truth", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
  { id: "s209", text: "Can we fuck??", type: "truth", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
  { id: "s210", text: "Give me a hot lapdance", type: "dare", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
  { id: "s212", text: "Suck my nipple or pussy for 3 minutes", type: "dare", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
  { id: "s213", text: "Kiss me for 5 minutes", type: "dare", category: "romantic", minIntimacy: 2, mode: ["one-on-one"] },
  { id: "s219", text: "What's your body count?", type: "truth", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },

  // --- NO SELF CONTROL (Level 2-3) ---
  { id: "nsc1", text: "If I showed up at your door right now, what happens first?", type: "truth", category: "flirty", minIntimacy: 2, mode: ["one-on-one"] },
  { id: "nsc2", text: "Send a voice note saying my name slowly.", type: "dare", category: "flirty", minIntimacy: 2, mode: ["one-on-one"] },
  { id: "nsc3", text: "What part of me distracts you the most?", type: "truth", category: "flirty", minIntimacy: 2, mode: ["one-on-one"] },
  { id: "nsc4", text: "Describe how you’d pull me closer.", type: "dare", category: "flirty", minIntimacy: 2, mode: ["one-on-one"] },
  { id: "nsc11", text: "Would you push me against the wall or let me?", type: "truth", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
  { id: "nsc16", text: "Describe a slow kiss from start to finish.", type: "dare", category: "romantic", minIntimacy: 2, mode: ["one-on-one"] },
  { id: "nsc22", text: "Tell me where your hands would go first.", type: "dare", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
  { id: "nsc40", text: "Send 'You wouldn’t survive me.'", type: "dare", category: "flirty", minIntimacy: 2, mode: ["one-on-one"] },
  { id: "nsc48", text: "Whisper something dangerous in a voice note.", type: "dare", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
  { id: "nsc51", text: "What would you do if I sat on your lap?", type: "truth", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
  { id: "nsc70", text: "Send your boldest one-line fantasy (non-explicit).", type: "dare", category: "flirty", minIntimacy: 2, mode: ["one-on-one"] },
  { id: "nsc96", text: "Send a confident 'You’re mine tonight.'", type: "dare", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
  { id: "h1", text: "What is your most adventurous sexual experience?", type: "truth", category: "spicy", minIntimacy: 3, mode: ["group", "one-on-one"] },
  { id: "h2", text: "Have you ever been caught in the act?", type: "truth", category: "embarrassing", minIntimacy: 2, mode: ["group", "one-on-one"] },
  { id: "h3", text: "What's the most scandalous thing you've done in public?", type: "truth", category: "spicy", minIntimacy: 3, mode: ["group", "one-on-one"] },
  { id: "h4", text: "Give another player a hickey or a very suggestive neck kiss.", type: "dare", category: "spicy", minIntimacy: 3, mode: ["group", "one-on-one"] },
  { id: "h5", text: "Whisper your dirtiest secret into another player's ear.", type: "dare", category: "spicy", minIntimacy: 3, mode: ["group"] },
  { id: "h6", text: "Take off one piece of clothing (not socks or shoes).", type: "dare", category: "spicy", minIntimacy: 3, mode: ["group", "one-on-one"] },
  { id: "h7", text: "What's your favorite part of my body?", type: "truth", category: "flirty", minIntimacy: 2, mode: ["one-on-one"] },
  { id: "h8", text: "If we were alone in a room right now, what would you want to do?", type: "truth", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
  { id: "h9", text: "Blindfold yourself and let another player touch you anywhere for 30 seconds.", type: "dare", category: "spicy", minIntimacy: 3, mode: ["group", "one-on-one"] },
  { id: "h10", text: "Describe your ideal 'spicy' night in detail.", type: "truth", category: "spicy", minIntimacy: 3, mode: ["one-on-one"] },
];

export function getFilteredPrompts(
  mode: GameMode,
  intimacyLevel: IntimacyLevel,
  categories: Category[],
  type: 'truth' | 'dare',
  excludeTexts: string[] = []
): Prompt[] {
  return STATIC_PROMPTS.filter(p => 
    p.type === type &&
    p.mode.includes(mode) &&
    p.minIntimacy <= intimacyLevel &&
    categories.includes(p.category) &&
    !excludeTexts.includes(p.text)
  );
}
