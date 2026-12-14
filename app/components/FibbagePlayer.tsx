"use client";

import { useCallback, useEffect, useState } from "react";

type CurrentRound = {
  assigned: boolean;
  waiting?: boolean;
  finished?: boolean;
  roundId?: string;
  roundNumber?: number;
  currentRound?: number;
  totalRounds?: number;
  blockStart?: number;
  blockEnd?: number;
  phase?: string;
  question?: string;
  status?: string;
  hasSubmitted?: boolean;
};

type VotingAnswer = {
  id: string;
  text: string;
  isOwn: boolean;
};

type VotingData = {
  roundId: string;
  question: string;
  answers: VotingAnswer[];
  hasVoted: boolean;
  selectedAnswerId: string | null;
  phase?: string;
  roundStatus?: string;
  roundNumber?: number;
  totalRounds?: number;
  blockStart?: number;
  blockEnd?: number;
  revealed?: boolean;
  correctAnswer?: string;
  explanation?: string | null;
};

export default function FibbagePlayer() {
  const [round, setRound] = useState<CurrentRound | null>(null);
  const [voting, setVoting] = useState<VotingData | null>(null);
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [votingId, setVotingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    try {
      const [currentResponse, votingResponse] = await Promise.all([
        fetch("/api/games/fibbage/current", { cache: "no-store" }),
        fetch("/api/games/fibbage/voting", { cache: "no-store" }),
      ]);

      if (currentResponse.ok) {
        const currentData: CurrentRound = await currentResponse.json();

        setRound((previous) => {
          const changedRound =
            previous?.roundId &&
            currentData.roundId &&
            previous.roundId !== currentData.roundId;

          if (changedRound) {
            setAnswer("");
            setMessage("");
            setError("");
          }

          return currentData;
        });
      }

      if (votingResponse.ok) {
        const votingData: VotingData = await votingResponse.json();
        setVoting(votingData.roundId ? votingData : null);
      }
    } catch (err) {
      console.error("Fibbage load error:", err);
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
    if (!round?.roundId || !answer.trim() || loading || round.hasSubmitted) {
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/games/fibbage/answer", {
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

      setMessage(data.message || "Твоя выдумка принята.");
      setRound((previous) =>
        previous ? { ...previous, hasSubmitted: true } : previous
      );
      setAnswer("");
      await loadData();
    } catch (err) {
      console.error("Fibbage submit error:", err);
      setError("Ошибка соединения. Попробуйте ещё раз.");
    } finally {
      setLoading(false);
    }
  }

  async function submitVote(roundId: string, answerId: string) {
    if (votingId || !voting || voting.hasVoted || voting.revealed) {
      return;
    }

    setVotingId(answerId);
    setError("");

    try {
      const response = await fetch("/api/games/fibbage/vote", {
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

      setVoting((previous) =>
        previous
          ? {
              ...previous,
              hasVoted: true,
              selectedAnswerId: answerId,
            }
          : previous
      );

      setMessage("Твой голос принят!");
    } catch (err) {
      console.error("Fibbage vote error:", err);
      setError("Ошибка соединения. Попробуйте ещё раз.");
    } finally {
      setVotingId(null);
    }
  }

  if (!round) {
    return (
      <section className="border border-white/10 bg-[#111111] p-6">
        <p className="text-sm text-white/50">ЗАГРУЖАЕМ FIBBAGE...</p>
      </section>
    );
  }

  if (round.finished || round.phase === "finished") {
    return (
      <section className="border border-[#A43B40]/40 bg-[#111111] p-6">
        <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">
          CASE FILE / FIBBAGE
        </p>
        <h1 className="mt-6 text-2xl font-black">ИГРА ЗАВЕРШЕНА.</h1>
        <p className="mt-3 text-sm text-white/50">
          Все {round.totalRounds || 12} вопросов завершены. Ожидаем результаты.
        </p>
      </section>
    );
  }

  const showVoting = Boolean(
    voting &&
      voting.answers.length > 0 &&
      (round.phase === "voting" ||
        round.phase === "reveal" ||
        voting.phase === "voting" ||
        voting.phase === "reveal" ||
        voting.revealed)
  );

  const currentNumber = round.roundNumber || round.currentRound || 1;
  const totalRounds = round.totalRounds || 12;
  const blockStart = round.blockStart || Math.floor((currentNumber - 1) / 4) * 4 + 1;
  const blockEnd = round.blockEnd || Math.min(blockStart + 3, totalRounds);
  const questionInBlock = currentNumber - blockStart + 1;

  return (
    <div className="space-y-6">
      {showVoting && voting ? (
        <section className="space-y-4">
          <div>
            <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">
              CASE FILE / FIBBAGE / VOTING
            </p>

            <p className="mt-5 text-xs tracking-[0.2em] text-white/40">
              ВОПРОС {voting.roundNumber || currentNumber} / {totalRounds}
            </p>

            <p className="mt-2 text-[10px] tracking-[0.18em] text-white/30">
              БЛОК {blockStart}–{blockEnd}
            </p>

            <h2 className="mt-3 text-2xl font-black">
              {voting.revealed ? "ВОТ КАК ВСЁ БЫЛО." : "КАКОЙ ОТВЕТ ПРАВИЛЬНЫЙ?"}
            </h2>
          </div>

          <div className="border border-[#A43B40]/40 bg-[#A43B40]/5 p-5">
            <p className="text-lg font-bold leading-relaxed">{voting.question}</p>
          </div>

          {voting.revealed ? (
            <div className="space-y-4 border border-emerald-500/30 bg-emerald-500/5 p-5">
              <p className="text-xs tracking-[0.2em] text-emerald-400">
                ПРАВИЛЬНЫЙ ОТВЕТ
              </p>
              <h3 className="text-xl font-black">{voting.correctAnswer}</h3>
              {voting.explanation && (
                <p className="text-sm leading-6 text-white/60">
                  {voting.explanation}
                </p>
              )}
              <p className="text-xs text-white/40">
                Следующий вопрос появится автоматически.
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {voting.answers.map((item, index) => {
                  const selected = voting.selectedAnswerId === item.id;

                  return (
                    <button
                      key={item.id}
                      onClick={() => submitVote(voting.roundId, item.id)}
                      disabled={
                        voting.hasVoted ||
                        item.isOwn ||
                        votingId !== null
                      }
                      className={`w-full border p-4 text-left transition ${
                        selected
                          ? "border-[#A43B40] bg-[#A43B40]/15"
                          : "border-white/10 bg-[#111111] hover:border-[#A43B40]"
                      } disabled:cursor-default disabled:opacity-60`}
                    >
                      <span className="mb-2 block text-[10px] tracking-[0.2em] text-white/40">
                        ВАРИАНТ {index + 1}
                      </span>
                      <span className="block text-base font-semibold leading-relaxed text-white">
                        {item.text}
                      </span>

                      {item.isOwn && (
                        <span className="mt-3 block text-[10px] tracking-wider text-white/30">
                          ТВОЯ ВЫДУМКА
                        </span>
                      )}

                      {selected && (
                        <span className="mt-3 block text-xs font-bold text-emerald-400">
                          ТВОЙ ГОЛОС
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {voting.hasVoted && (
                <p className="border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm font-bold text-emerald-400">
                  ГОЛОС ПРИНЯТ. ОЖИДАЕМ ОСТАЛЬНЫХ.
                </p>
              )}
            </>
          )}
        </section>
      ) : (
        <section className="border border-[#A43B40]/40 bg-[#111111] p-6">
          <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">
            CASE FILE / FIBBAGE
          </p>

          <p className="mt-7 text-xs tracking-[0.2em] text-white/40">
            ВОПРОС {currentNumber} / {totalRounds}
          </p>

          <div className="mt-2 flex items-center justify-between gap-3">
            <p className="text-[10px] tracking-[0.18em] text-white/35">
              СБОР ОТВЕТОВ · БЛОК {blockStart}–{blockEnd}
            </p>
            <p className="text-xs tabular-nums text-white/40">
              {questionInBlock} / {blockEnd - blockStart + 1}
            </p>
          </div>

          <div className="mt-3 h-1 overflow-hidden bg-white/10">
            <div
              className="h-full bg-[#A43B40] transition-all"
              style={{
                width: `${(questionInBlock / (blockEnd - blockStart + 1)) * 100}%`,
              }}
            />
          </div>

          <h1 className="mt-6 text-3xl font-black">ПРИДУМАЙ ЛОЖЬ.</h1>

          <div className="mt-6 border border-[#A43B40]/40 bg-[#A43B40]/5 p-5">
            <p className="text-lg font-bold leading-relaxed">
              {round.question || "Ожидаем вопрос..."}
            </p>
          </div>

          {round.hasSubmitted ? (
            <div className="mt-6 border border-emerald-500/30 bg-emerald-500/5 p-5">
              <p className="font-bold text-emerald-400">
                ТВОЯ ВЫДУМКА ПРИНЯТА.
              </p>
              <p className="mt-2 text-sm text-white/60">
                Ожидаем остальных игроков. Как только все ответят, появится
                следующий вопрос.
              </p>
            </div>
          ) : round.status === "collecting_answers" ||
            round.phase === "collecting_answers" ? (
            <>
              <label className="mt-7 block text-xs tracking-[0.15em] text-white/50">
                ТВОЙ ВЫДУМАННЫЙ ОТВЕТ
              </label>

              <textarea
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
                maxLength={200}
                rows={3}
                placeholder="Придумай правдоподобную ложь..."
                className="mt-3 w-full resize-none border border-white/15 bg-black p-4 text-base text-white outline-none placeholder:text-white/25 focus:border-[#A43B40]"
              />

              <p className="mt-2 text-right text-xs text-white/30">
                {answer.length} / 200
              </p>

              <button
                onClick={submitAnswer}
                disabled={!answer.trim() || loading}
                className="mt-4 w-full bg-[#A43B40] px-5 py-4 text-sm font-bold tracking-wider text-white transition hover:bg-[#bd4b51] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {loading ? "ОТПРАВЛЯЕМ..." : "ОТПРАВИТЬ ВЫДУМКУ →"}
              </button>
            </>
          ) : (
            <div className="mt-6 border border-white/10 p-5">
              <p className="font-bold">ОЖИДАЕМ ПЕРЕХОДА К СЛЕДУЮЩЕЙ ФАЗЕ.</p>
              <p className="mt-2 text-sm text-white/50">
                Экран обновится автоматически.
              </p>
            </div>
          )}
        </section>
      )}

      {message && <p className="text-sm text-emerald-400">{message}</p>}

      {error && (
        <p className="border border-red-500/30 bg-red-500/5 p-4 text-sm text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
