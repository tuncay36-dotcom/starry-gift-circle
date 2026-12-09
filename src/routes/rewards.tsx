import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { GameApp } from "@/components/game/app";

export const Route = createFileRoute("/rewards")({
  validateSearch: z.object({ tab: z.enum(["referrals", "tasks", "withdraw"]).catch("referrals") }),
  head: () => ({ meta: [
    { title: "GameLevel — Rewards Hub" },
    { name: "description", content: "Claim referral milestones, complete reviewed YouTube tasks, and request manual withdrawals." },
    { property: "og:title", content: "GameLevel — Rewards Hub" },
    { property: "og:description", content: "Earn rewards through referrals, daily streaks, and reviewed YouTube tasks." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: () => {
    const { tab } = Route.useSearch();
    return <GameApp screen="rewards" rewardTab={tab} />;
  },
});
