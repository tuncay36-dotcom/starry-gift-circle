import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { GameApp } from "@/components/game/app";

export const Route = createFileRoute("/rewards")({
  validateSearch: z.object({ tab: z.enum(["referrals", "tasks", "withdraw"]).catch("referrals") }),
  head: () => ({ meta: [
    { title: "GameLevel — Rewards Hub" },
    { name: "description", content: "Watch ads, complete Instagram, TikTok, and YouTube tasks, claim referral milestones, and request withdrawals." },
    { property: "og:title", content: "GameLevel — Rewards Hub" },
    { property: "og:description", content: "Earn Stars through Adsgram ads, social tasks, referrals, daily streaks, and YouTube tasks." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: RewardsRouteComponent,
});

function RewardsRouteComponent() {
  const { tab } = Route.useSearch();
  return <GameApp screen="rewards" rewardTab={tab} />;
}
