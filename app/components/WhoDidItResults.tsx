"use client";

import { useEffect, useState } from "react";

type WhoDidItResult = {
  player_id: string;
  nickname: string;
  coins: number;
  awarded_now: number;
};

export default function WhoDidItResults({ code }: { code: string }) {
  const [results, setResults] = useState<WhoDidItResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const resultsResponse = await fetch(
          `/api/games/who_did_it/results?code=${encodeURIComponent(code)}`,
          { cache: "no-store" }
        );
        const resultsData = await resultsResponse.json();

        if (!resultsResponse.ok) {
          throw new Error(
            resultsData.error || "Не удалось загрузить результаты."
          );
        }

        if (active) {
          setResults(resultsData.results ?? []);
          setError("");
        }
      } catch (e) {
        if (active) {
          setError(
            e instanceof Error
              ? e.message
              : "Ошибка загрузки результатов."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [code]);


  const winner = results[0];

  return (
    <section className="mx-auto w-full max-w-5xl">
      <div className="text-center">
        <p className="text-xs tracking-[0.3em] text-[#B7474C]">
          CASE FILE / FINAL REPORT
        </p>
        <h1 className="mt-7 text-4xl font-black md:text-7xl">
          ДЕЛО ЗАКРЫТО.
        </h1>
        <p className="mt-5 text-sm tracking-widest text-white/40">
          ИТОГИ ТРЁХ ПАРТИЙ
        </p>
      </div>

      {loading ? (
        <p className="mt-10 text-center text-sm text-white/45">
          ПОДСЧИТЫВАЕМ РЕЗУЛЬТАТЫ...
        </p>
      ) : error && results.length === 0 ? (
        <p className="mt-10 border border-white/10 bg-[#111] p-6 text-center text-sm text-[#D77878]">
          {error}
        </p>
      ) : results.length === 0 ? (
        <p className="mt-10 border border-white/10 bg-[#111] p-6 text-center text-sm text-white/50">
          РЕЗУЛЬТАТЫ ПОКА НЕ НАЙДЕНЫ.
        </p>
      ) : (
        <>
          {winner && (
            <div className="mt-10 border border-[#A43B40]/50 bg-[#A43B40]/10 p-6 text-center md:p-8">
              <p className="text-[10px] tracking-[0.3em] text-[#D77878]">
                ПОБЕДИТЕЛЬ
              </p>
              <h2 className="mt-4 break-words text-3xl font-black md:text-5xl">
                {winner.nickname}
              </h2>
              <p className="mt-3 text-xl font-bold text-[#D77878]">
                {winner.awarded_now} ОЧКОВ
              </p>
            </div>
          )}

          <div className="mt-8 border border-white/10 bg-[#111]">
            <div className="grid grid-cols-[48px_minmax(0,1fr)_auto] gap-3 border-b border-white/10 px-4 py-4 text-[9px] tracking-[0.15em] text-white/35 sm:grid-cols-[60px_minmax(0,1fr)_auto] sm:px-8">
              <span>МЕСТО</span>
              <span>ИГРОК</span>
              <span className="text-right">ОЧКИ / МОНЕТЫ</span>
            </div>

            {results.map((player, index) => (
              <div
                key={player.player_id}
                className="grid grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-3 border-b border-white/5 px-4 py-5 last:border-0 sm:grid-cols-[60px_minmax(0,1fr)_auto] sm:px-8"
              >
                <span
                  className={`text-xl font-black ${
                    index === 0 ? "text-[#D77878]" : "text-white/35"
                  }`}
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0">
                  <p className="break-words font-bold">{player.nickname}</p>
                  <p className="mt-1 text-[9px] tracking-widest text-green-400">
                    +{player.awarded_now} ЗА ЭТУ ИГРУ
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-black tabular-nums">
                    {player.awarded_now}
                  </p>
                  <p className="mt-1 text-[9px] text-white/35">
                    {player.coins} МОНЕТ ВСЕГО
                  </p>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {error && results.length > 0 && (
        <p className="mt-4 text-center text-sm text-[#D77878]">{error}</p>
      )}


      <p className="mt-8 text-center text-[9px] tracking-[0.25em] text-white/25">
        CASE FILE © 2026 — END OF REPORT
      </p>
    </section>
  );
}
