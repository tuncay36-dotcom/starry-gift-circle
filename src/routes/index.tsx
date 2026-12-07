import { createFileRoute } from "@tanstack/react-router";
import { GameApp } from "@/components/game/app";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "GameLevel — Home" },
      { name: "description", content: "Play GameLevel, join the gift pool, and explore the reward wheel and store." },
      { property: "og:title", content: "GameLevel — Home" },
      { property: "og:description", content: "Play GameLevel, send Telegram Stars gifts, and explore rewards." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <GameApp screen="play" />,
});
