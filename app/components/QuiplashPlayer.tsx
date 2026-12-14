
"use client";

import { useCallback, useEffect, useState } from "react";

type CurrentRound = {
  assigned: boolean;
  waiting?: boolean;
  finished?: boolean;
  roundId?: string;
  roundNumber?: number;
  pairNumber?: number;
  totalRounds?: number;
  question?: string;
  status?: string;
  hasSubmitted?: boolean;
};

type VotingPair = {
  roundId: string;
  pairNumber: number;
  answers: {
    id: string;
    text: string;
  }[];
  missingAnswer?: boolean;
  hasVoted: boolean;
  selectedAnswerId: string | null;
  status: string;
};

export default function QuiplashPlayer() {
  const [round, setRound] = useState<CurrentRound | null>(null);
  const [pairs, setPairs] = useState<VotingPair[]>([]);
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [votingId, setVotingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    try {
      const [currentResponse, votingResponse] = await Promise.all([
        fetch("/api/games/quiplash/current", {
          cache: "no-store",
        }),
        fetch("/api/games/quiplash/voting", {
          cache: "no-store",
        }),
      ]);

      if (currentResponse.ok) {
        const currentData = await currentResponse.json();
        setRound(currentData);
      }

      if (votingResponse.ok) {
        const votingData = await votingResponse.json();
        setPairs(votingData.pairs ?? []);
      }
    } catch (err) {
      console.error("Quiplash load error:", err);
    }
  }, []);

  useEffect(() => {
    void loadData();

    const interval = window.setInterval(() => {
      void loadData();
    }, 1200);

    return () => window.clearInterval(interval);
  }, [loadData]);

  async function submitAnswer() {
    if (!round?.roundId || !answer.trim() || loading) return;

    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/games/quiplash/answer", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          roundId: round.roundId,
          answer: answer.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Не удалось отправить ответ.");
        return;
      }

      setMessage(data.message || "Ответ принят.");
      setRound((previous) =>
        previous
          ? { ...previous, hasSubmitted: true }
          : previous
      );

      setAnswer("");
      await loadData();
    } catch (err) {
      console.error("Quiplash submit error:", err);
      setError("Ошибка соединения. Попробуйте ещё раз.");
    } finally {
      setLoading(false);
    }
  }

  async function submitVote(roundId: string, answerId: string) {
    if (votingId) return;

    setVotingId(roundId);
    setError("");

    try {
      const response = await fetch("/api/games/quiplash/vote", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          roundId,
          answerId,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Не удалось отправить голос.");
        await loadData();
        return;
      }

      setPairs((previous) =>
        previous.map((pair) =>
          pair.roundId === roundId
            ? {
                ...pair,
                hasVoted: true,
                selectedAnswerId: answerId,
              }
            : pair
        )
      );

      setMessage("Твой голос принят!");
    } catch (err) {
      console.error("Quiplash vote error:", err);
      setError("Ошибка соединения. Попробуйте ещё раз.");
    } finally {
      setVotingId(null);
    }
  }

  if (!round) {
    return (
      <section className="border border-white/10 bg-[#111111] p-6">
        <p className="text-sm text-white/50">
          ЗАГРУЖАЕМ ИГРУ...
        </p>
      </section>
    );
  }

  const currentVotingPair = pairs[0] ?? null;

  return (
    <div className="space-y-6">
      {round.finished && (
        <section className="border border-[#A43B40]/40 bg-[#111111] p-6">
          <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">
            CASE FILE / QUIPLASH
          </p>
          <h1 className="mt-6 text-2xl font-black">
            ИГРА ЗАВЕРШЕНА.
          </h1>
          <p className="mt-3 text-sm text-white/50">
            Все циклы завершены. Ожидаем результаты.
          </p>
        </section>
      )}

      {!round.finished && round.assigned && (
        <section className="border border-[#A43B40]/40 bg-[#111111] p-6">
          <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">
            CASE FILE / QUIPLASH
          </p>

          <p className="mt-7 text-xs tracking-[0.2em] text-white/40">
            ЦИКЛ {round.roundNumber} / {round.totalRounds}
            {" · "}
            ПАРА {round.pairNumber}
          </p>

          <h1 className="mt-4 text-3xl font-black">
            ТВОЙ ВОПРОС.
          </h1>

          <div className="mt-6 border border-[#A43B40]/40 bg-[#A43B40]/5 p-5">
            <p className="text-lg font-bold leading-relaxed">
              {round.question}
            </p>
          </div>

          {round.hasSubmitted ? (
            <div className="mt-6 border border-emerald-500/30 bg-emerald-500/5 p-5">
              <p className="font-bold text-emerald-400">
                ОТВЕТ ОТПРАВЛЕН.
              </p>
              <p className="mt-2 text-sm text-white/60">
                {message || "Ожидаем завершения этапа."}
              </p>
            </div>
          ) : round.status === "answering" ? (
            <>
              <label className="mt-7 block text-xs tracking-[0.15em] text-white/50">
                ТВОЙ ОТВЕТ
              </label>

              <textarea
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
                maxLength={300}
                rows={4}
                placeholder="Придумай самый смешной ответ..."
                className="mt-3 w-full resize-none border border-white/15 bg-black p-4 text-base text-white outline-none placeholder:text-white/25 focus:border-[#A43B40]"
              />

              <p className="mt-2 text-right text-xs text-white/30">
                {answer.length} / 300
              </p>

              <button
                onClick={submitAnswer}
                disabled={!answer.trim() || loading}
                className="mt-4 w-full bg-[#A43B40] px-5 py-4 text-sm font-bold tracking-wider text-white transition hover:bg-[#bd4b51] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {loading ? "ОТПРАВЛЯЕМ..." : "ОТПРАВИТЬ ОТВЕТ →"}
              </button>
            </>
          ) : (
            <div className="mt-6 border border-white/10 p-5">
              <p className="font-bold">ОТВЕТЫ ПРИНЯТЫ.</p>
              <p className="mt-2 text-sm text-white/50">
                Ожидаем показа вашей пары на большом экране.
              </p>
            </div>
          )}
        </section>
      )}

      {!round.finished && !round.assigned && !currentVotingPair && (
        <section className="border border-white/10 bg-[#111111] p-6">
          <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">
            CASE FILE / QUIPLASH
          </p>
          <h1 className="mt-5 text-2xl font-black">
            ОЖИДАЕМ СЛЕДУЮЩИЙ ЭТАП.
          </h1>
          <p className="mt-3 text-sm leading-6 text-white/50">
            Следи за большим экраном. Когда начнётся голосование, здесь
            появятся ответы.
          </p>
        </section>
      )}

      {!round.finished && currentVotingPair && (
        <section className="space-y-4">
          <div>
            <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">
              CASE FILE / VOTING
            </p>
            <h2 className="mt-2 text-2xl font-black">
              ВЫБЕРИ ЛУЧШИЙ ОТВЕТ.
            </h2>
            <p className="mt-2 text-sm text-white/40">
              Сейчас голосуем за пару {currentVotingPair.pairNumber}.
            </p>
          </div>

          <div className="border border-white/10 bg-[#111111] p-5">
            <p className="text-xs tracking-[0.2em] text-white/40">
              ПАРА {currentVotingPair.pairNumber}
            </p>

            <div className="mt-4 space-y-3">
              {currentVotingPair.answers.map((item, index) => {
                const selected =
                  currentVotingPair.selectedAnswerId === item.id;

                return (
                  <button
                    key={item.id}
                    onClick={() =>
                      submitVote(currentVotingPair.roundId, item.id)
                    }
                    disabled={
                      currentVotingPair.hasVoted ||
                      votingId !== null
                    }
                    className={`w-full border p-4 text-left transition ${
                      selected
                        ? "border-[#A43B40] bg-[#A43B40]/15"
                        : "border-white/10 bg-black hover:border-[#A43B40]"
                    } disabled:cursor-default`}
                  >
                    <span className="mb-2 block text-[10px] tracking-[0.2em] text-white/40">
                      ОТВЕТ {index + 1}
                    </span>
                    <span className="block text-base font-semibold leading-relaxed text-white">
                      {item.text}
                    </span>

                    {selected && (
                      <span className="mt-3 block text-xs font-bold text-emerald-400">
                        ТВОЙ ГОЛОС
                      </span>
                    )}
                  </button>
                );
              })}

              {currentVotingPair.missingAnswer && (
                <div className="border border-dashed border-white/15 bg-white/[0.02] p-4">
                  <span className="mb-2 block text-[10px] tracking-[0.2em] text-white/30">
                    ОТВЕТ 2
                  </span>
                  <span className="block text-sm italic text-white/35">
                    Ответ не поступил
                  </span>
                  <span className="mt-3 block text-[10px] tracking-wider text-white/25">
                    НЕДОСТУПНО ДЛЯ ГОЛОСОВАНИЯ
                  </span>
                </div>
              )}
            </div>

            {currentVotingPair.hasVoted && (
              <p className="mt-4 text-xs font-bold text-emerald-400">
                ГОЛОС ПРИНЯТ. ОЖИДАЕМ ОСТАЛЬНЫХ.
              </p>
            )}
          </div>
        </section>
      )}

      {message && !round.hasSubmitted && !currentVotingPair?.hasVoted && (
        <p className="text-sm text-emerald-400">{message}</p>
      )}

      {error && (
        <p className="border border-red-500/30 bg-red-500/5 p-4 text-sm text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
