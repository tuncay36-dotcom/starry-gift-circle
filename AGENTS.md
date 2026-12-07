<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Users are identified by verified Telegram WebApp initData (src/lib/telegram.server.ts); all data access goes through server functions with the service-role client — tables have RLS on and no client policies. Why: no app accounts, Telegram is the identity.
- Telegram Bot API is called directly with the TELEGRAM_BOT_TOKEN secret (needed for initData HMAC). Webhook at /api/public/telegram/webhook, verified by a secret derived from the token.
- Gift settlement (recipient credit + admin wallet fee) happens only in the settle_gift SQL function, called on successful_payment. Why: atomic, idempotent.
- Fee split logic lives in src/lib/gifts.ts splitAmount, covered by src/test/gifts.test.ts.
- Game rewards and purchase settlement use transactional SQL functions with row locks and action IDs; server helpers verify Telegram identity before privileged access to prevent retries from duplicating rewards.
- Admin authorization uses a separate locked game_admins table of verified Telegram IDs, never a shared PIN, because a PIN cannot prove bot ownership.
- XP is recorded in xp_events for UTC weekly leaderboards; tap batches are bounded and idempotent so clients cannot submit unlimited or duplicate XP.
- Shared game screens live in components/game with leaf routes for Play, Wheel, Rewards, and Store; all screens share the verified Telegram session and query cache.
- Telegram profiles reuse players; level, stars_balance, and spin_tickets are generated from existing transactional fields to prevent divergent balances or duplicate accounts.
- Pending taps use a Telegram-ID-scoped retry buffer with stable action IDs across navigation/reopening; only server-validated game actions award XP, never browser storage.
- Gift and payment history reads are scoped to the verified Telegram caller and include pending outcomes so uncompleted transactions remain visible.
