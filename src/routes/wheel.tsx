import { createFileRoute } from "@tanstack/react-router";
import { GameApp } from "@/components/game/app";

export const Route = createFileRoute("/wheel")({
  head: () => ({ meta: [
    { title: "GameLevel — Reward Wheel" },
    { name: "description", content: "Spin the GameLevel wheel for XP and rewards." },
    { property: "og:title", content: "GameLevel — Reward Wheel" },
    { property: "og:description", content: "Spin the GameLevel wheel for XP and rewards." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: () => <GameApp screen="wheel" />,
});
