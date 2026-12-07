import { createFileRoute } from "@tanstack/react-router";
import { GameApp } from "@/components/game/app";

export const Route = createFileRoute("/rewards")({
  head: () => ({ meta: [
    { title: "GameLevel — Daily Rewards" },
    { name: "description", content: "Claim daily rewards and view the GameLevel leaderboard." },
    { property: "og:title", content: "GameLevel — Daily Rewards" },
    { property: "og:description", content: "Claim daily rewards and view the GameLevel leaderboard." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: () => <GameApp screen="rewards" />,
});
