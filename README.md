# SpicyCircle

Multiplayer Truth or Dare for groups and couples. Local Party (pass the
phone) works fully offline; Online Multiplayer uses room codes.

## Stack (Cloudflare, free tier)

- Cloudflare Pages (static build, `dist`) + Pages Functions (`functions/api`)
- D1 database `spicycircle` (binding `DB`): rooms, players, game_state
- Online sync is short-interval polling (2s) — no realtime service needed
- Guest identity is a signed token issued by `/api/guest`
- Stripe Spicy Pass checkout via `/api/create-checkout-session`
- Custom prompts via `/api/prompt` (server-side Gemini, static fallback)

## Develop

```bash
npm install
npm run dev     # UI only; online rooms need the API below
npm run lint
npm test
npm run build
```

## Deploy (Cloudflare Pages)

1. Create D1 database `spicycircle`, put its ID in `wrangler.toml`.
2. Apply `migrations/0001_init.sql`, `migrations/0002_import_rooms.sql`
   (81 rooms imported from the previous Supabase export, all closed), then
   `migrations/0003_close_rooms.sql`, then `migrations/0004_player_avatar.sql`.
   Rooms close permanently when the host exits or after 2 hours of
   inactivity; a closed room can never be rejoined or reopened by code.
   Refreshing restores an open room. 1-on-1 rooms hold two players;
   group rooms hold up to 20.
3. Create Pages project `spicycircle` from this repo, branch `main`,
   build `npm run build`, output `dist`. Bind D1 as `DB`.
4. Set secrets: `SESSION_SECRET` (required for online rooms),
   `PAYSTACK_SECRET_KEY` (Spicy Pass, ₦1,500 default; optional `PAYSTACK_PLAN_CODE` for a recurring plan, `PAYSTACK_AMOUNT_KOBO` to change price; webhook URL `https://spicycircle.fidetv.online/api/paystack/webhook`), `GEMINI_API_KEY` (custom prompts),
   optional `GEMINI_MODEL`, `APP_URL`.
5. Verify on the `*.pages.dev` preview, then add custom domain
   `spicycircle.fidetv.online`.
