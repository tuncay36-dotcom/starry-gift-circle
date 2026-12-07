import { createFileRoute } from "@tanstack/react-router";
import { GameApp } from "@/components/game/app";

export const Route = createFileRoute("/store")({
  head: () => ({ meta: [
    { title: "GameLevel — Store" },
    { name: "description", content: "Browse GameLevel VIP passes, spin purchases and packs." },
    { property: "og:title", content: "GameLevel — Store" },
    { property: "og:description", content: "Browse GameLevel VIP passes, spin purchases and packs." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: () => <GameApp screen="store" />,
});
