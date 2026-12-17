
"use client";

import { useEffect, useState } from "react";
import QuiplashPlayer from "./QuiplashPlayer";
import FibbagePlayer from "./FibbagePlayer";
import AvitoPlayer from "./AvitoPlayer";
import WhoDidItPlayer from "./WhoDidItPlayer";

export default function GamePlayerRouter({
  code,
}: {
  code: string;
}) {
  const [game, setGame] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const res = await fetch(
          `/api/rooms/${encodeURIComponent(code)}`,
          { cache: "no-store" }
        );

        const data = await res.json();

        if (!res.ok) {
          throw new Error(
            data.error || "Не удалось определить игру."
          );
        }

        if (active) {
          setGame(data.room?.selected_game ?? null);
        }
      } catch (e) {
        if (active) {
          setError(
            e instanceof Error
              ? e.message
              : "Ошибка загрузки."
          );
        }
      }
    }

    void load();

    const timer = window.setInterval(() => void load(), 2000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [code]);

  if (error) {
    return (
      <p className="text-sm text-[#D77878]">{error}</p>
    );
  }

  if (!game) {
    return (
      <p className="text-sm text-white/40">
        ЗАГРУЖАЕМ ИГРУ...
      </p>
    );
  }

  if (game === "fibbage") return <FibbagePlayer />;
  if (game === "avito") return <AvitoPlayer />;
  if (game === "who_did_it") return <WhoDidItPlayer />;

  return <QuiplashPlayer />;
}
