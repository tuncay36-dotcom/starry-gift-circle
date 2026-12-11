import { createFileRoute } from "@tanstack/react-router";
import { GameApp } from "@/components/game/app";

export const Route = createFileRoute("/store")({
  head: () => ({ meta: [
    { title: "GameLevel — VIP & Mega Pack" },
    { name: "description", content: "Get the 5 Stars VIP Pass or the Mega Pack with VIP, 15 spins, and 10,000 XP." },
    { property: "og:title", content: "GameLevel — VIP & Mega Pack" },
    { property: "og:description", content: "Unlock 2x XP, daily VIP spins, weekly pool access, and withdrawals." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: () => <GameApp screen="store" />,
});
