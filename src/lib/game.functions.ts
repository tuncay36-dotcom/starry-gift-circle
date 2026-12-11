import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { AdPlatform } from "@/config/advertise";
import { GIFTS, splitAmount } from "./gifts";

const auth = z.object({ initData: z.string().min(1).max(16000) });

async function ctx(initData: string) {
  const { gameContext } = await import("./game.server");
  return gameContext(initData);
}

export const getState = createServerFn({ method: "POST" })
  .inputValidator((d) => auth.parse(d))
  .handler(async ({ data }) => {
    const { user, db } = await ctx(data.initData);
    const today = new Date().toISOString().slice(0, 10);
    const [meResult, poolResult, giftsResult, refResult, leadersResult, adminResult, requestsResult, purchasesResult, claimsResult, weeklyResult, tasksResult, submissionsResult, withdrawalsResult, campaignsResult, socialResult, activeCampaignsResult, sponsoredClaimsResult] = await Promise.all([
      db.from("players").select("stars_balance,game_level,spin_tickets,in_pool,first_name,xp,vip,boost_until,last_free_spin,last_vip_spin,last_checkin,streak,pool_multiplier,permanent_xp_boost,ads_watched_today,ads_watched_date").eq("telegram_id", user.id).single(),
      db.from("players").select("telegram_id", { count: "exact", head: true }).eq("in_pool", true),
      db.from("gifts").select("id,sender_id,recipient_id,gift_type,amount,net,status,created_at,paid_at").or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`).order("created_at", { ascending: false }).limit(20),
      db.from("referrals").select("invitee_id").eq("inviter_id", user.id),
      db.rpc("weekly_leaders"),
      db.from("game_admins").select("telegram_id").eq("telegram_id", user.id).maybeSingle(),
      db.from("usdt_requests").select("id,product,txid,status,created_at,reviewed_at").eq("player_id", user.id).order("created_at", { ascending: false }).limit(50),
      db.from("star_purchases").select("id,product,amount,status,created_at").eq("player_id", user.id).order("created_at", { ascending: false }).limit(50),
      db.from("referral_claims").select("milestone").eq("inviter_id", user.id),
      db.rpc("weekly_pool_status"),
      db.from("youtube_tasks").select("id,title,url,reward_type,reward_amount").eq("status", "active").order("created_at", { ascending: false }).limit(20),
      db.from("task_submissions").select("task_id,status").eq("player_id", user.id),
      db.from("withdrawals").select("id,amount,method,destination,status,created_at,reviewed_at").eq("player_id", user.id).order("created_at", { ascending: false }).limit(30),
      db.from("ad_campaigns").select("id,platform,title,target_url,youtube_url,target_clicks,current_clicks,price_usdt,txid,payment_method,status,created_at").eq("advertiser_id", user.id).order("created_at", { ascending: false }).limit(20),
      db.from("social_task_claims").select("task_id").eq("player_id", user.id),
      db.from("ad_campaigns").select("id,platform,title,target_url,youtube_url,target_clicks,current_clicks,reward_stars").eq("status", "active").order("created_at", { ascending: false }).limit(30),
      db.from("sponsored_task_claims").select("campaign_id").eq("player_id", user.id),
    ]);
    for (const result of [meResult, poolResult, giftsResult, refResult, leadersResult, adminResult, requestsResult, purchasesResult, claimsResult, weeklyResult, tasksResult, submissionsResult, withdrawalsResult, campaignsResult, socialResult, activeCampaignsResult, sponsoredClaimsResult]) {
      if (result.error) {
        console.error("GameLevel state read failed", result.error);
        throw new Error("Could not load game data");
      }
    }
    const referralIds = (refResult.data ?? []).map((row) => row.invitee_id);
    const qualifiedResult = referralIds.length
      ? await db.from("players").select("telegram_id", { count: "exact", head: true }).in("telegram_id", referralIds).gte("total_ads_watched", 5).or("vip.eq.true,xp.gte.1000")
      : { count: 0, error: null };
    if (qualifiedResult.error) throw new Error("Could not load referrals");

    const me = meResult.data;
    const gifts = giftsResult.data ?? [];
    const ids = [...new Set(gifts.flatMap((g) => [g.sender_id, g.recipient_id]))];
    const { data: names } = ids.length
      ? await db.from("players").select("telegram_id,first_name").in("telegram_id", ids)
      : { data: [] };
    const nameOf = (id: number) => names?.find((n) => n.telegram_id === id)?.first_name ?? "Player";
    const weekly = weeklyResult.data?.[0];

    const completedSponsoredIds = new Set((sponsoredClaimsResult.data ?? []).map((row) => row.campaign_id));

    return {
      userId: user.id,
      xp: me?.xp ?? 0,
      level: me?.game_level ?? 1,
      vip: me?.vip ?? false,
      boosted: Boolean(me?.boost_until && new Date(me.boost_until).getTime() > Date.now()),
      freeSpin: me?.last_free_spin !== today,
      vipSpin: Boolean(me?.vip && me.last_vip_spin !== today),
      paidSpins: me?.spin_tickets ?? 0,
      checkedIn: me?.last_checkin === today,
      streak: me?.streak ?? 0,
      adsWatchedToday: me?.ads_watched_date === today ? (me?.ads_watched_today ?? 0) : 0,
      completedSocialTasks: (socialResult.data ?? []).map((row) => row.task_id),
      referrals: qualifiedResult.count ?? 0,
      totalReferrals: referralIds.length,
      claimedMilestones: (claimsResult.data ?? []).map((row) => row.milestone),
      poolMultiplier: Number(me?.pool_multiplier ?? 1),
      permanentBoost: me?.permanent_xp_boost ?? false,
      weeklyPool: Number(weekly?.stars ?? 0),
      weeklyEndsAt: weekly?.ends_at ?? "",
      leaders: (leadersResult.data ?? []).map((leader) => ({ userId: leader.player_id, name: leader.first_name, xp: Number(leader.xp) })),
      isAdmin: Boolean(adminResult.data),
      requests: requestsResult.data ?? [],
      purchases: purchasesResult.data ?? [],
      tasks: (tasksResult.data ?? []).map((task) => ({
        ...task,
        reward_amount: Number(task.reward_amount),
        submissionStatus: submissionsResult.data?.find((submission) => submission.task_id === task.id)?.status ?? null,
      })),
      sponsoredTasks: (activeCampaignsResult.data ?? [])
        .filter((row) => row.current_clicks < row.target_clicks)
        .map((row) => ({
          id: row.id,
          platform: row.platform as AdPlatform,
          title: row.title,
          url: row.target_url || row.youtube_url,
          targetClicks: row.target_clicks,
          currentClicks: row.current_clicks,
          remainingClicks: Math.max(0, row.target_clicks - row.current_clicks),
          rewardStars: Number(row.reward_stars),
          completed: completedSponsoredIds.has(row.id),
        })),
      withdrawals: (withdrawalsResult.data ?? []).map((row) => ({ ...row, amount: Number(row.amount) })),
      campaigns: (campaignsResult.data ?? []).map((row) => ({
        ...row,
        price_usdt: Number(row.price_usdt),
      })),
      name: me?.first_name ?? user.first_name,
      balance: Number(me?.stars_balance ?? 0),
      inPool: me?.in_pool ?? false,
      poolSize: poolResult.count ?? 0,
      history: gifts.map((g) => ({
        id: g.id,
        sent: g.sender_id === user.id,
        other: nameOf(g.sender_id === user.id ? g.recipient_id : g.sender_id),
        giftType: g.gift_type,
        amount: g.sender_id === user.id ? g.amount : g.net,
        status: g.status,
        paidAt: g.paid_at,
        createdAt: g.created_at,
      })),
    };
  });

export const setPool = createServerFn({ method: "POST" })
  .inputValidator((d) => auth.extend({ join: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    const { user, db } = await ctx(data.initData);
    const { error } = await db.from("players").update({ in_pool: data.join, joined_pool_at: data.join ? new Date().toISOString() : null }).eq("telegram_id", user.id);
    if (error) throw new Error("Could not update pool membership");
    return { ok: true };
  });

export const createGift = createServerFn({ method: "POST" })
  .inputValidator((d) => auth.extend({ giftId: z.string() }).parse(d))
  .handler(async ({ data }) => {
    const gift = GIFTS.find((g) => g.id === data.giftId);
    if (!gift) throw new Error("Unknown gift");
    const { user, db } = await ctx(data.initData);
    const { data: pool } = await db.from("players").select("telegram_id,first_name").eq("in_pool", true).neq("telegram_id", user.id).limit(500);
    if (!pool?.length) return { error: "No one else is in the pool yet. Invite friends!" as const };
    const recipient = pool[Math.floor(Math.random() * pool.length)];
    if (!recipient) return { error: "No recipient available" as const };
    const { fee, net } = splitAmount(gift.stars);
    const { data: row, error } = await db.from("gifts").insert({ sender_id: user.id, recipient_id: recipient.telegram_id, gift_type: gift.id, amount: gift.stars, fee, net }).select("id").single();
    if (error || !row) throw new Error("Could not create gift");
    const { tg } = await import("./telegram.server");
    const link = await tg<string>("createInvoiceLink", {
      title: `${gift.emoji} ${gift.name} gift`,
      description: `Send a ${gift.name} to ${recipient.first_name} on GameLevel`,
      payload: row.id,
      currency: "XTR",
      prices: [{ label: gift.name, amount: gift.stars }],
    });
    return { link, recipient: recipient.first_name };
  });
