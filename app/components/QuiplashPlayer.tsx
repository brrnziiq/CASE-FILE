"use client";

import { useCallback, useEffect, useState } from "react";

type Assignment = {
  roundId: string;
  roundNumber: number;
  pairNumber: number;
  totalRounds: number;
  question: string;
  status: string;
  hasSubmitted: boolean;
};

type CurrentData = {
  assigned: boolean;
  waiting?: boolean;
  finished?: boolean;
  roundNumber?: number;
  totalRounds?: number;
  rounds?: Assignment[];
  roundId?: string;
  pairNumber?: number;
  question?: string;
  status?: string;
  hasSubmitted?: boolean;
};

type VotingPair = {
  roundId: string;
  pairNumber: number;
  answers: { id: string; text: string }[];
  missingAnswer?: boolean;
  hasVoted: boolean;
  selectedAnswerId: string | null;
  status: string;
};

export default function QuiplashPlayer() {
  const [current, setCurrent] = useState<CurrentData | null>(null);
  const [pairs, setPairs] = useState<VotingPair[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [votingId, setVotingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    try {
      const [currentResponse, votingResponse] = await Promise.all([
        fetch("/api/games/quiplash/current", { cache: "no-store" }),
        fetch("/api/games/quiplash/voting", { cache: "no-store" }),
      ]);

      if (currentResponse.ok) {
        const currentData: CurrentData = await currentResponse.json();
        if (!currentData.rounds && currentData.assigned && currentData.roundId) {
          currentData.rounds = [{
            roundId: currentData.roundId,
            roundNumber: currentData.roundNumber ?? 1,
            pairNumber: currentData.pairNumber ?? 1,
            totalRounds: currentData.totalRounds ?? 6,
            question: currentData.question ?? "",
            status: currentData.status ?? "answering",
            hasSubmitted: Boolean(currentData.hasSubmitted),
          }];
        }
        setCurrent(currentData);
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
    const interval = window.setInterval(() => void loadData(), 1200);
    return () => window.clearInterval(interval);
  }, [loadData]);

  async function submitAnswer(roundId: string) {
    const answer = (answers[roundId] ?? "").trim();
    if (!answer || loadingId) return;

    setLoadingId(roundId);
    setError("");

    try {
      const response = await fetch("/api/games/quiplash/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roundId, answer }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Не удалось отправить ответ.");
        return;
      }

      setMessage(data.message || "Ответ принят.");
      setAnswers((previous) => ({ ...previous, [roundId]: "" }));
      await loadData();
    } catch (err) {
      console.error("Quiplash submit error:", err);
      setError("Ошибка соединения. Попробуйте ещё раз.");
    } finally {
      setLoadingId(null);
    }
  }

  async function submitVote(roundId: string, answerId: string) {
    if (votingId) return;
    setVotingId(roundId);
    setError("");

    try {
      const response = await fetch("/api/games/quiplash/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roundId, answerId }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Не удалось отправить голос.");
        await loadData();
        return;
      }

      setPairs((previous) => previous.map((pair) =>
        pair.roundId === roundId
          ? { ...pair, hasVoted: true, selectedAnswerId: answerId }
          : pair
      ));
      setMessage("Твой голос принят!");
    } catch (err) {
      console.error("Quiplash vote error:", err);
      setError("Ошибка соединения. Попробуйте ещё раз.");
    } finally {
      setVotingId(null);
    }
  }

  if (!current) {
    return <section className="border border-white/10 bg-[#111111] p-6"><p className="text-sm text-white/50">ЗАГРУЖАЕМ ИГРУ...</p></section>;
  }

  const assignments = current.rounds ?? [];
  const currentVotingPair = pairs[0] ?? null;

  return (
    <div className="space-y-6">
      {current.finished && (
        <section className="border border-[#A43B40]/40 bg-[#111111] p-6">
          <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">CASE FILE / QUIPLASH</p>
          <h1 className="mt-6 text-2xl font-black">ИГРА ЗАВЕРШЕНА.</h1>
          <p className="mt-3 text-sm text-white/50">Все циклы завершены. Ожидаем результаты.</p>
        </section>
      )}

      {!current.finished && current.assigned && assignments.length > 0 && (
        <div className="space-y-5">
          {assignments.length > 1 && (
            <div className="border border-[#A43B40]/40 bg-[#A43B40]/5 p-4">
              <p className="text-xs font-bold tracking-wider text-[#D66A70]">У ТЕБЯ ДВЕ ПАРЫ В ЭТОМ ЦИКЛЕ</p>
              <p className="mt-2 text-sm text-white/60">Отправь отдельный ответ на каждый вопрос.</p>
            </div>
          )}

          {assignments.map((assignment, index) => (
            <section key={assignment.roundId} className="border border-[#A43B40]/40 bg-[#111111] p-6">
              <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">CASE FILE / QUIPLASH</p>
              <p className="mt-7 text-xs tracking-[0.2em] text-white/40">
                ЦИКЛ {assignment.roundNumber} / {assignment.totalRounds} · ПАРА {assignment.pairNumber}
                {assignments.length > 1 ? ` · ЗАДАНИЕ ${index + 1} ИЗ ${assignments.length}` : ""}
              </p>
              <h2 className="mt-4 text-2xl font-black">ТВОЙ ВОПРОС.</h2>
              <div className="mt-6 border border-[#A43B40]/40 bg-[#A43B40]/5 p-5">
                <p className="text-lg font-bold leading-relaxed">{assignment.question}</p>
              </div>

              {assignment.hasSubmitted ? (
                <div className="mt-6 border border-emerald-500/30 bg-emerald-500/5 p-5">
                  <p className="font-bold text-emerald-400">ОТВЕТ ОТПРАВЛЕН.</p>
                  <p className="mt-2 text-sm text-white/60">Ожидаем завершения этапа.</p>
                </div>
              ) : assignment.status === "answering" ? (
                <>
                  <label className="mt-7 block text-xs tracking-[0.15em] text-white/50">ТВОЙ ОТВЕТ</label>
                  <textarea
                    value={answers[assignment.roundId] ?? ""}
                    onChange={(event) => setAnswers((previous) => ({ ...previous, [assignment.roundId]: event.target.value }))}
                    maxLength={300}
                    rows={4}
                    placeholder="Придумай самый смешной ответ..."
                    className="mt-3 w-full resize-none border border-white/15 bg-black p-4 text-base text-white outline-none placeholder:text-white/25 focus:border-[#A43B40]"
                  />
                  <p className="mt-2 text-right text-xs text-white/30">{(answers[assignment.roundId] ?? "").length} / 300</p>
                  <button
                    onClick={() => submitAnswer(assignment.roundId)}
                    disabled={!(answers[assignment.roundId] ?? "").trim() || loadingId !== null}
                    className="mt-4 w-full bg-[#A43B40] px-5 py-4 text-sm font-bold tracking-wider text-white transition hover:bg-[#bd4b51] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {loadingId === assignment.roundId ? "ОТПРАВЛЯЕМ..." : "ОТПРАВИТЬ ОТВЕТ →"}
                  </button>
                </>
              ) : (
                <div className="mt-6 border border-white/10 p-5">
                  <p className="font-bold">ПРИЁМ ОТВЕТОВ ЗАВЕРШЁН.</p>
                  <p className="mt-2 text-sm text-white/50">Ожидаем показа пары на большом экране.</p>
                </div>
              )}
            </section>
          ))}
        </div>
      )}

      {!current.finished && !current.assigned && !currentVotingPair && (
        <section className="border border-white/10 bg-[#111111] p-6">
          <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">CASE FILE / QUIPLASH</p>
          <h1 className="mt-5 text-2xl font-black">ОЖИДАЕМ СЛЕДУЮЩИЙ ЭТАП.</h1>
          <p className="mt-3 text-sm leading-6 text-white/50">Следи за большим экраном. Когда начнётся голосование, здесь появятся ответы.</p>
        </section>
      )}

      {!current.finished && currentVotingPair && (
        <section className="space-y-4">
          <div>
            <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">CASE FILE / VOTING</p>
            <h2 className="mt-2 text-2xl font-black">ВЫБЕРИ ЛУЧШИЙ ОТВЕТ.</h2>
            <p className="mt-2 text-sm text-white/40">Сейчас голосуем за пару {currentVotingPair.pairNumber}.</p>
          </div>
          <div className="border border-white/10 bg-[#111111] p-5">
            <p className="text-xs tracking-[0.2em] text-white/40">ПАРА {currentVotingPair.pairNumber}</p>
            <div className="mt-4 space-y-3">
              {currentVotingPair.answers.map((item, index) => {
                const selected = currentVotingPair.selectedAnswerId === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => submitVote(currentVotingPair.roundId, item.id)}
                    disabled={currentVotingPair.hasVoted || votingId !== null}
                    className={`w-full border p-4 text-left transition ${selected ? "border-[#A43B40] bg-[#A43B40]/15" : "border-white/10 bg-black hover:border-[#A43B40]"} disabled:cursor-default`}
                  >
                    <span className="mb-2 block text-[10px] tracking-[0.2em] text-white/40">ОТВЕТ {index + 1}</span>
                    <span className="block text-base font-semibold leading-relaxed text-white">{item.text}</span>
                    {selected && <span className="mt-3 block text-xs font-bold text-emerald-400">ТВОЙ ГОЛОС</span>}
                  </button>
                );
              })}
              {currentVotingPair.missingAnswer && (
                <div className="border border-dashed border-white/15 bg-white/[0.02] p-4">
                  <span className="mb-2 block text-[10px] tracking-[0.2em] text-white/30">ОТВЕТ 2</span>
                  <span className="block text-sm italic text-white/35">Ответ не поступил</span>
                  <span className="mt-3 block text-[10px] tracking-wider text-white/25">НЕДОСТУПНО ДЛЯ ГОЛОСОВАНИЯ</span>
                </div>
              )}
            </div>
            {currentVotingPair.hasVoted && <p className="mt-4 text-xs font-bold text-emerald-400">ГОЛОС ПРИНЯТ. ОЖИДАЕМ ОСТАЛЬНЫХ.</p>}
          </div>
        </section>
      )}

      {message && <p className="text-sm text-emerald-400">{message}</p>}
      {error && <p className="border border-red-500/30 bg-red-500/5 p-4 text-sm text-red-400">{error}</p>}
    </div>
  );
}
