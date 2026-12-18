
"use client";

import { useEffect, useState } from "react";
import ReturnToLobbyButton from "./ReturnToLobbyButton";

type Result = {
  player_id: string;
  nickname: string;
  coins: number;
  awarded_now: number;
};

export default function QuiplashResults({
  code,
}: {
  code: string;
}) {
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadResults() {
      try {
        const response = await fetch(
          `/api/games/quiplash/results?code=${encodeURIComponent(code)}`,
          { cache: "no-store" }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || "Не удалось загрузить результаты."
          );
        }

        if (active) {
          setResults(data.results ?? []);
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Ошибка загрузки результатов."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadResults();

    return () => {
      active = false;
    };
  }, [code]);

  if (loading) {
    return (
      <section className="w-full max-w-4xl text-center">
        <p className="text-xs tracking-[0.3em] text-white/40">
          ПОДСЧИТЫВАЕМ РЕЗУЛЬТАТЫ...
        </p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="w-full max-w-4xl text-center">
        <p className="text-xs tracking-[0.3em] text-[#B7474C]">
          RESULTS / ERROR
        </p>
        <p className="mt-5 text-sm text-white/60">{error}</p>
      </section>
    );
  }

  const winner = results[0];

  return (
    <section className="w-full max-w-5xl">
      <div className="text-center">
        <p className="text-xs tracking-[0.35em] text-[#B7474C]">
          CASE FILE / QUIPLASH / FINAL REPORT
        </p>

        <h1 className="mt-7 text-5xl font-black tracking-tight md:text-7xl">
          ДЕЛО ЗАКРЫТО.
        </h1>

        <p className="mt-5 text-sm tracking-widest text-white/40">
          ИТОГИ РАССЛЕДОВАНИЯ
        </p>
      </div>

      {winner && (
        <div className="mt-12 border border-[#A43B40]/50 bg-[#A43B40]/10 p-8 text-center md:p-12">
          <p className="text-[10px] tracking-[0.3em] text-[#D77878]">
            ЛУЧШИЙ РЕЗУЛЬТАТ
          </p>

          <h2 className="mt-5 text-4xl font-black md:text-6xl">
            {winner.nickname}
          </h2>

          <p className="mt-5 text-2xl font-bold text-[#D77878]">
            {winner.coins} COINS
          </p>
        </div>
      )}

      <div className="mt-10 border border-white/10 bg-[#111111]">
        <div className="grid grid-cols-[60px_1fr_auto] border-b border-white/10 px-5 py-4 text-[9px] tracking-[0.2em] text-white/35 md:px-8">
          <span>МЕСТО</span>
          <span>ИГРОК</span>
          <span>МОНЕТЫ</span>
        </div>

        {results.map((player, index) => (
          <div
            key={player.player_id}
            className="grid grid-cols-[60px_1fr_auto] items-center border-b border-white/5 px-5 py-5 last:border-0 md:px-8"
          >
            <span
              className={`text-xl font-black ${
                index === 0
                  ? "text-[#D77878]"
                  : "text-white/35"
              }`}
            >
              {String(index + 1).padStart(2, "0")}
            </span>

            <div>
              <p className="font-bold">{player.nickname}</p>
              {player.awarded_now > 0 && (
                <p className="mt-1 text-[9px] tracking-widest text-green-400">
                  +{player.awarded_now} ЗА ЭТУ ИГРУ
                </p>
              )}
            </div>

            <span className="text-lg font-black tabular-nums">
              {player.coins}
            </span>
          </div>
        ))}
      </div>

      <ReturnToLobbyButton />

      <p className="mt-8 text-center text-[9px] tracking-[0.25em] text-white/25">
        CASE FILE © 2026 — END OF REPORT
      </p>
    </section>
  );
}
