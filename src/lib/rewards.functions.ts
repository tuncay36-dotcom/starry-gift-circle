import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  SPONSORED_TASK_REWARD_STARS,
  getAdvertisePackage,
  isValidPlatformUrl,
} from "@/config/advertise";
import { STORE, WITHDRAW_MINIMUM } from "./economy";

const auth = z.object({ initData: z.string().min(1).max(16000) });
const reviewInput = { id: z.string().uuid(), approve: z.boolean() };
const campaignInput = auth.extend({
  platform: z.enum(["telegram", "youtube", "instagram", "tiktok"]),
  title: z.string().trim().min(3, "Enter a campaign title (min 3 characters)").max(80, "Title must be 80 characters or less"),
  url: z.string().trim().url("Enter a valid URL").max(500),
  targetClicks: z.union([z.literal(100), z.literal(500), z.literal(1000)]),
  txid: z.string().trim().regex(/^[a-zA-Z0-9+/_=-]{16,128}$/, "Enter a valid transaction ID / hash"),
}).superRefine((value, ctx) => {
  if (!isValidPlatformUrl(value.platform, value.url)) {
    ctx.addIssue({
      code: "custom",
      path: ["url"],
      message: `Enter a valid ${value.platform} URL`,
    });
  }
});

export const gameAction = createServerFn({ method: "POST" })
  .inputValidator((d) => auth.extend({ id: z.string().uuid(), action: z.enum(["tap", "spin", "checkin", "watch_ad"]), count: z.number().int().min(0).max(90).default(0) }).parse(d))
  .handler(async ({ data }) => {
    const { gameContext } = await import("./game.server");
    const { user, db } = await gameContext(data.initData);
    const { randomInt } = await import("node:crypto");
    const { data: result, error } = await db.rpc("game_action", { _player: user.id, _id: data.id, _action: data.action, _count: data.count, _roll: data.action === "spin" ? randomInt(10000) : 0 });
    if (error) throw new Error(error.message);
    return result as { action: string; xp: number; index?: number; label?: string; stars?: number; adsWatchedToday?: number };
  });

export const purchaseStars = createServerFn({ method: "POST" })
  .inputValidator((d) => auth.extend({ product: z.enum(["vip", "mega", "spin"]) }).parse(d))
  .handler(async ({ data }) => {
    const { gameContext } = await import("./game.server");
    const { user, db } = await gameContext(data.initData);
    const { tg } = await import("./telegram.server");
    const amount = STORE[data.product].stars;
    const { data: purchase, error } = await db.from("star_purchases").insert({ player_id: user.id, product: data.product, amount }).select("id").single();
    if (error || !purchase) throw new Error("Could not create purchase");
    const title = data.product === "vip" ? "GameLevel VIP Pass" : data.product === "mega" ? "GameLevel Mega Pack" : "GameLevel Lucky Wheel spin";
    const description = data.product === "vip" ? "2x tap XP, daily VIP spin, weekly pool and withdrawals" : data.product === "mega" ? "VIP, 15 spin tickets and 10,000 XP" : "One extra Lucky Wheel spin";
    const link = await tg<string>("createInvoiceLink", { title, description, payload: `purchase:${purchase.id}`, currency: "XTR", prices: [{ label: title, amount }] });
    return { link };
  });

export const submitUsdt = createServerFn({ method: "POST" })
  .inputValidator((d) => auth.extend({ product: z.enum(["vip", "mega"]), txid: z.string().trim().regex(/^[a-fA-F0-9]{64}$/, "Enter a 64-character transaction ID") }).parse(d))
  .handler(async ({ data }) => {
    const { gameContext } = await import("./game.server");
    const { user, db } = await gameContext(data.initData);
    const { error } = await db.from("usdt_requests").insert({ player_id: user.id, product: data.product, txid: data.txid.toLowerCase() });
    if (error) throw new Error(error.code === "23505" ? "This transaction ID has already been submitted" : "Could not submit payment");
    return { ok: true };
  });

export const claimReferral = createServerFn({ method: "POST" })
  .inputValidator((d) => auth.extend({ milestone: z.union([z.literal(1), z.literal(3), z.literal(5), z.literal(10)]) }).parse(d))
  .handler(async ({ data }) => {
    const { gameContext } = await import("./game.server");
    const { user, db } = await gameContext(data.initData);
    const { data: result, error } = await db.rpc("claim_referral", { _player: user.id, _milestone: data.milestone });
    if (error) throw new Error(error.message);
    return result;
  });

export const submitCampaign = createServerFn({ method: "POST" })
  .inputValidator((d) => campaignInput.parse(d))
  .handler(async ({ data }) => {
    const pkg = getAdvertisePackage(data.targetClicks);
    if (!pkg) throw new Error("Invalid ad package");
    const { gameContext } = await import("./game.server");
    const { user, db } = await gameContext(data.initData);
    const { error } = await db.from("ad_campaigns").insert({
      advertiser_id: user.id,
      platform: data.platform,
      title: data.title,
      target_url: data.url,
      youtube_url: data.url,
      package_size: pkg.clicks,
      target_clicks: pkg.clicks,
      current_clicks: 0,
      reward_stars: SPONSORED_TASK_REWARD_STARS,
      payment_method: "usdt",
      price_stars: 0,
      price_usdt: pkg.usdt,
      txid: data.txid,
      status: "pending",
    });
    if (error) {
      throw new Error(error.code === "23505" ? "This transaction ID has already been submitted" : "Could not submit campaign");
    }
    return { ok: true };
  });

export const submitTaskProof = createServerFn({ method: "POST" })
  .inputValidator((d) => auth.extend({
    taskId: z.string().uuid(),
    contentType: z.enum(["image/png", "image/jpeg", "image/webp"]),
    image: z.string().min(20).max(4_200_000),
  }).parse(d))
  .handler(async ({ data }) => {
    const { gameContext } = await import("./game.server");
    const { user, db } = await gameContext(data.initData);
    const [{ data: task, error: taskError }, { data: existing, error: existingError }] = await Promise.all([
      db.from("youtube_tasks").select("id").eq("id", data.taskId).eq("status", "active").maybeSingle(),
      db.from("task_submissions").select("id").eq("task_id", data.taskId).eq("player_id", user.id).maybeSingle(),
    ]);
    if (taskError || existingError) throw new Error("Could not validate task");
    if (!task) throw new Error("This task is no longer active");
    if (existing) throw new Error("This task has already been submitted");
    const bytes = Buffer.from(data.image, "base64");
    if (!bytes.length || bytes.byteLength > 3 * 1024 * 1024) throw new Error("Image must be smaller than 3 MB");
    const validSignature = data.contentType === "image/png"
      ? bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
      : data.contentType === "image/jpeg"
        ? bytes.subarray(0, 3).toString("hex") === "ffd8ff"
        : bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP";
    if (!validSignature) throw new Error("The selected file is not a valid image");
    const extension = data.contentType === "image/png" ? "png" : data.contentType === "image/jpeg" ? "jpg" : "webp";
    const path = `${user.id}/${data.taskId}/${crypto.randomUUID()}.${extension}`;
    const upload = await db.storage.from("task-proofs").upload(path, bytes, { contentType: data.contentType, upsert: false });
    if (upload.error) {
      console.error("Task proof upload failed", upload.error);
      throw new Error("Could not upload screenshot");
    }
    const { error } = await db.from("task_submissions").insert({ task_id: data.taskId, player_id: user.id, proof_path: path });
    if (error) {
      await db.storage.from("task-proofs").remove([path]);
      throw new Error(error.code === "23505" ? "This task has already been submitted" : "Could not save submission");
    }
    return { ok: true };
  });

export const claimSocialTask = createServerFn({ method: "POST" })
  .inputValidator((d) => auth.extend({ taskId: z.enum(["instagram", "tiktok"]) }).parse(d))
  .handler(async ({ data }) => {
    const { gameContext } = await import("./game.server");
    const { user, db } = await gameContext(data.initData);
    const { data: result, error } = await db.rpc("claim_social_task", { _player: user.id, _task_id: data.taskId });
    if (error) throw new Error(error.message);
    return result as { taskId: string; stars: number };
  });

export const claimSponsoredTask = createServerFn({ method: "POST" })
  .inputValidator((d) => auth.extend({ campaignId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { gameContext } = await import("./game.server");
    const { user, db } = await gameContext(data.initData);
    const { data: result, error } = await db.rpc("claim_sponsored_task", { _player: user.id, _campaign_id: data.campaignId });
    if (error) throw new Error(error.message);
    return result as { campaignId: string; stars: number; currentClicks: number; targetClicks: number; completed: boolean };
  });

export const requestWithdrawal = createServerFn({ method: "POST" })
  .inputValidator((d) => auth.extend({
    amount: z.number().min(WITHDRAW_MINIMUM).max(1_000_000).refine((v) => Math.abs(Math.round(v * 100) - v * 100) < 1e-6, "Enter up to 2 decimal places"),
    method: z.enum(["usdt_ton", "usdt_trc20", "telegram_stars"]),
    destination: z.string().trim().min(3).max(160),
  }).parse(d))
  .handler(async ({ data }) => {
    const { gameContext } = await import("./game.server");
    const { user, db } = await gameContext(data.initData);
    const amount = Math.round(data.amount * 100) / 100;
    const { data: id, error } = await db.rpc("request_withdrawal", { _player: user.id, _amount: amount, _method: data.method, _destination: data.destination });
    if (error) throw new Error(error.message);
    return { id };
  });

export const adminRequests = createServerFn({ method: "POST" })
  .inputValidator((d) => auth.parse(d))
  .handler(async ({ data }) => {
    const { adminContext } = await import("./game.server");
    const { db } = await adminContext(data.initData);
    const { data: rows, error } = await db.from("usdt_requests").select("id,player_id,product,txid,created_at").eq("status", "pending").order("created_at").limit(100);
    if (error) throw new Error("Could not load requests");
    return rows;
  });

export const adminHub = createServerFn({ method: "POST" })
  .inputValidator((d) => auth.parse(d))
  .handler(async ({ data }) => {
    const { adminContext } = await import("./game.server");
    const { db } = await adminContext(data.initData);
    const [usdt, tasks, campaigns, withdrawals] = await Promise.all([
      db.from("usdt_requests").select("id,player_id,product,txid,created_at").eq("status", "pending").order("created_at").limit(100),
      db.from("task_submissions").select("id,player_id,task_id,proof_path,created_at,youtube_tasks(title)").eq("status", "pending").order("created_at").limit(50),
      db.from("ad_campaigns").select("id,advertiser_id,platform,title,target_url,youtube_url,target_clicks,price_usdt,txid,payment_method,created_at").eq("status", "pending").order("created_at").limit(50),
      db.from("withdrawals").select("id,player_id,amount,method,destination,created_at").eq("status", "pending").order("created_at").limit(100),
    ]);
    for (const result of [usdt, tasks, campaigns, withdrawals]) if (result.error) throw new Error("Could not load admin reviews");
    const submissions = await Promise.all((tasks.data ?? []).map(async (row) => {
      const signed = await db.storage.from("task-proofs").createSignedUrl(row.proof_path, 600);
      let proofUrl = signed.data?.signedUrl ?? "";
      const publicBase = process.env["VITE_SUPABASE_URL"];
      if (proofUrl && publicBase) {
        const url = new URL(proofUrl);
        const base = new URL(publicBase);
        url.protocol = base.protocol;
        url.host = base.host;
        proofUrl = url.toString();
      }
      return { id: row.id, playerId: row.player_id, title: row.youtube_tasks?.title ?? "YouTube task", proofUrl, createdAt: row.created_at };
    }));
    return {
      usdt: usdt.data ?? [],
      submissions,
      campaigns: (campaigns.data ?? []).map((row) => ({ ...row, price_usdt: Number(row.price_usdt) })),
      withdrawals: withdrawals.data ?? [],
    };
  });

export const reviewUsdt = createServerFn({ method: "POST" })
  .inputValidator((d) => auth.extend(reviewInput).parse(d))
  .handler(async ({ data }) => {
    const { adminContext } = await import("./game.server");
    const { user, db } = await adminContext(data.initData);
    const { data: result, error } = await db.rpc("review_usdt", { _admin: user.id, _id: data.id, _approve: data.approve });
    if (error) throw new Error("Could not review request");
    return { ok: result };
  });

export const reviewTask = createServerFn({ method: "POST" })
  .inputValidator((d) => auth.extend(reviewInput).parse(d))
  .handler(async ({ data }) => {
    const { adminContext } = await import("./game.server");
    const { user, db } = await adminContext(data.initData);
    const { data: result, error } = await db.rpc("review_task", { _admin: user.id, _id: data.id, _approve: data.approve });
    if (error) throw new Error("Could not review task");
    return { ok: result };
  });

export const reviewCampaign = createServerFn({ method: "POST" })
  .inputValidator((d) => auth.extend(reviewInput).parse(d))
  .handler(async ({ data }) => {
    const { adminContext } = await import("./game.server");
    const { user, db } = await adminContext(data.initData);
    const { data: result, error } = await db.rpc("review_campaign", { _admin: user.id, _id: data.id, _approve: data.approve });
    if (error) throw new Error("Could not review campaign");
    return { ok: result };
  });

export const reviewWithdrawal = createServerFn({ method: "POST" })
  .inputValidator((d) => auth.extend(reviewInput).parse(d))
  .handler(async ({ data }) => {
    const { adminContext } = await import("./game.server");
    const { user, db } = await adminContext(data.initData);
    const { data: result, error } = await db.rpc("review_withdrawal", { _admin: user.id, _id: data.id, _paid: data.approve });
    if (error) throw new Error("Could not review withdrawal");
    return { ok: result };
  });
