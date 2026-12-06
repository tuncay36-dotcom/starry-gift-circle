import { verifyInitData } from "./telegram.server";

export async function gameContext(initData: string) {
  const user = verifyInitData(initData);
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const start = new URLSearchParams(initData).get("start_param");
  const ref = start?.match(/^ref_(\d+)$/)?.[1];
  const { error } = await db.rpc("register_game_player", { _id: user.id, _name: user.first_name, _username: user.username ?? "", ... (ref ? { _ref: Number(ref) } : {}) });
  if (error) throw new Error("Could not load player");
  return { user, db };
}

export async function adminContext(initData: string) {
  const context = await gameContext(initData);
  const { data, error } = await context.db.from("game_admins").select("telegram_id").eq("telegram_id", context.user.id).maybeSingle();
  if (error || !data) throw new Error("Forbidden");
  return context;
}