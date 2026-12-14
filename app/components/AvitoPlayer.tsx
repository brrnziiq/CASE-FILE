"use client";

import { useCallback, useEffect, useState } from "react";

type CurrentRound = {
  assigned?: boolean;
  waiting?: boolean;
  finished?: boolean;
  roundId?: string;
  roundNumber?: number;
  currentRound?: number;
  totalRounds?: number;
  phase?: string;
  status?: string;
  imageUrl?: string;
  imagePath?: string;
  hasSubmitted?: boolean;
};

type AvitoAnswer = {
  id: string;
  title: string;
  description: string;
  isOwn: boolean;
  author?: string;
  votes?: number;
};

type VotingData = {
  roundId: string;
  roundNumber?: number;
  totalRounds?: number;
  phase?: string;
  roundStatus?: string;
  imageUrl?: string;
  answers: AvitoAnswer[];
  hasVoted: boolean;
  selectedAnswerId: string | null;
  revealed?: boolean;
};

export default function AvitoPlayer() {
  const [round, setRound] = useState<CurrentRound | null>(null);
  const [voting, setVoting] = useState<VotingData | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [votingId, setVotingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    try {
      const [currentResponse, votingResponse] = await Promise.all([
        fetch("/api/games/avito/current", { cache: "no-store" }),
        fetch("/api/games/avito/voting", { cache: "no-store" }),
      ]);

      if (currentResponse.ok) {
        const currentData: CurrentRound = await currentResponse.json();
        setRound((previous) => {
          const changedRound =
            previous?.roundId &&
            currentData.roundId &&
            previous.roundId !== currentData.roundId;

          if (changedRound) {
            setTitle("");
            setDescription("");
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
      console.error("Avito load error:", err);
    }
  }, []);

  useEffect(() => {
    void loadData();
    const interval = window.setInterval(() => void loadData(), 1200);
    return () => window.clearInterval(interval);
  }, [loadData]);

  async function submitAnswer() {
    if (
      !round?.roundId ||
      !title.trim() ||
      !description.trim() ||
      loading ||
      round.hasSubmitted
    ) {
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/games/avito/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roundId: round.roundId,
          title: title.trim(),
          description: description.trim(),
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Не удалось отправить объявление.");
        return;
      }

      setMessage(data.message || "Объявление принято.");
      setRound((previous) =>
        previous ? { ...previous, hasSubmitted: true } : previous
      );
      setTitle("");
      setDescription("");
      await loadData();
    } catch (err) {
      console.error("Avito submit error:", err);
      setError("Ошибка соединения. Попробуйте ещё раз.");
    } finally {
      setLoading(false);
    }
  }

  async function submitVote(roundId: string, answerId: string) {
    if (!voting || voting.hasVoted || voting.revealed || votingId) return;

    setVotingId(answerId);
    setError("");

    try {
      const response = await fetch("/api/games/avito/vote", {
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

      setVoting((previous) =>
        previous
          ? { ...previous, hasVoted: true, selectedAnswerId: answerId }
          : previous
      );
      setMessage("Твой голос принят!");
    } catch (err) {
      console.error("Avito vote error:", err);
      setError("Ошибка соединения. Попробуйте ещё раз.");
    } finally {
      setVotingId(null);
    }
  }

  if (!round) {
    return (
      <section className="border border-white/10 bg-[#111111] p-6">
        <p className="text-sm text-white/50">ЗАГРУЖАЕМ ОБЪЯВЛЕНИЕ...</p>
      </section>
    );
  }

  if (round.finished || round.phase === "finished") {
    return (
      <section className="border border-[#A43B40]/40 bg-[#111111] p-6">
        <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">CASE FILE / AVITO</p>
        <h1 className="mt-6 text-2xl font-black">ИГРА ЗАВЕРШЕНА.</h1>
        <p className="mt-3 text-sm text-white/50">Все {round.totalRounds || 12} объявлений готовы. Ожидаем результаты.</p>
      </section>
    );
  }

  const showVoting = Boolean(
    voting &&
      voting.answers?.length > 0 &&
      (round.phase === "voting" || round.phase === "reveal" ||
        voting.phase === "voting" || voting.phase === "reveal" || voting.revealed)
  );
  const currentNumber = round.roundNumber || round.currentRound || 1;
  const totalRounds = round.totalRounds || 12;
  const imageUrl = (showVoting ? voting?.imageUrl : round.imageUrl) || "";

  return (
    <div className="space-y-6">
      {showVoting && voting ? (
        <section className="space-y-4">
          <div>
            <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">CASE FILE / AVITO / VOTING</p>
            <p className="mt-5 text-xs tracking-[0.2em] text-white/40">ОБЪЯВЛЕНИЕ {voting.roundNumber || currentNumber} / {totalRounds}</p>
            <h2 className="mt-3 text-2xl font-black">{voting.revealed ? "РЕЗУЛЬТАТЫ ГОЛОСОВАНИЯ." : "ВЫБЕРИ ЛУЧШЕЕ ОБЪЯВЛЕНИЕ."}</h2>
          </div>

          {imageUrl && <img src={imageUrl} alt="Фотография для объявления" className="max-h-[420px] w-full border border-white/10 object-contain bg-black" />}

          {voting.revealed ? (
            <div className="space-y-3">
              {voting.answers.map((item, index) => (
                <article key={item.id} className="border border-[#A43B40]/30 bg-[#111111] p-4">
                  <p className="text-[10px] tracking-[0.2em] text-white/35">ОБЪЯВЛЕНИЕ {index + 1}</p>
                  <h3 className="mt-2 text-lg font-black">{item.title}</h3>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-white/70">{item.description}</p>
                  {item.author && <p className="mt-3 text-xs text-white/40">АВТОР: {item.author}</p>}
                  {typeof item.votes === "number" && <p className="mt-1 text-xs font-bold text-emerald-400">ГОЛОСОВ: {item.votes}</p>}
                </article>
              ))}
              <p className="text-xs text-white/40">Следующее объявление появится автоматически.</p>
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
                      disabled={voting.hasVoted || item.isOwn || votingId !== null}
                      className={`w-full border p-4 text-left transition ${selected ? "border-[#A43B40] bg-[#A43B40]/15" : "border-white/10 bg-[#111111] hover:border-[#A43B40]"} disabled:cursor-default disabled:opacity-60`}
                    >
                      <span className="mb-2 block text-[10px] tracking-[0.2em] text-white/40">ОБЪЯВЛЕНИЕ {index + 1}</span>
                      <span className="block text-base font-black text-white">{item.title}</span>
                      <span className="mt-2 block whitespace-pre-wrap text-sm leading-6 text-white/65">{item.description}</span>
                      {item.isOwn && <span className="mt-3 block text-[10px] tracking-wider text-white/30">ТВОЁ ОБЪЯВЛЕНИЕ</span>}
                      {selected && <span className="mt-3 block text-xs font-bold text-emerald-400">ТВОЙ ГОЛОС</span>}
                    </button>
                  );
                })}
              </div>
              {voting.hasVoted && <p className="border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm font-bold text-emerald-400">ГОЛОС ПРИНЯТ. ОЖИДАЕМ ОСТАЛЬНЫХ.</p>}
            </>
          )}
        </section>
      ) : (
        <section className="border border-[#A43B40]/40 bg-[#111111] p-6">
          <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">CASE FILE / AVITO</p>
          <p className="mt-7 text-xs tracking-[0.2em] text-white/40">ОБЪЯВЛЕНИЕ {currentNumber} / {totalRounds}</p>
          <div className="mt-3 h-1 overflow-hidden bg-white/10"><div className="h-full bg-[#A43B40] transition-all" style={{ width: `${(currentNumber / totalRounds) * 100}%` }} /></div>
          <h1 className="mt-6 text-3xl font-black">ПРОДАЙ ЭТО.</h1>
          <p className="mt-2 text-sm text-white/45">Придумай заголовок и описание для этой фотографии.</p>

          {imageUrl ? (
            <img src={imageUrl} alt="Фотография для объявления" className="mt-6 max-h-[440px] w-full border border-white/10 object-contain bg-black" />
          ) : (
            <div className="mt-6 flex min-h-48 items-center justify-center border border-white/10 bg-black text-xs text-white/35">ЗАГРУЖАЕМ ФОТОГРАФИЮ...</div>
          )}

          {round.hasSubmitted ? (
            <div className="mt-6 border border-emerald-500/30 bg-emerald-500/5 p-5">
              <p className="font-bold text-emerald-400">ТВОЁ ОБЪЯВЛЕНИЕ ПРИНЯТО.</p>
              <p className="mt-2 text-sm text-white/60">Ожидаем остальных игроков. Голосование начнётся автоматически.</p>
            </div>
          ) : round.status === "collecting_answers" || round.phase === "collecting_answers" ? (
            <>
              <label className="mt-7 block text-xs tracking-[0.15em] text-white/50">ЗАГОЛОВОК ОБЪЯВЛЕНИЯ</label>
              <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={100} placeholder="Например: Срочно, отдам почти бесплатно" className="mt-3 w-full border border-white/15 bg-black p-4 text-base text-white outline-none placeholder:text-white/25 focus:border-[#A43B40]" />
              <p className="mt-2 text-right text-xs text-white/30">{title.length} / 100</p>

              <label className="mt-5 block text-xs tracking-[0.15em] text-white/50">ОПИСАНИЕ</label>
              <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} rows={5} placeholder="Опиши товар так, чтобы его захотели купить..." className="mt-3 w-full resize-none border border-white/15 bg-black p-4 text-base text-white outline-none placeholder:text-white/25 focus:border-[#A43B40]" />
              <p className="mt-2 text-right text-xs text-white/30">{description.length} / 500</p>

              <button onClick={submitAnswer} disabled={!title.trim() || !description.trim() || loading} className="mt-4 w-full bg-[#A43B40] px-5 py-4 text-sm font-bold tracking-wider text-white transition hover:bg-[#bd4b51] disabled:cursor-not-allowed disabled:opacity-40">{loading ? "ОТПРАВЛЯЕМ..." : "ОТПРАВИТЬ ОБЪЯВЛЕНИЕ →"}</button>
            </>
          ) : (
            <div className="mt-6 border border-white/10 p-5"><p className="font-bold">ОЖИДАЕМ ПЕРЕХОДА К СЛЕДУЮЩЕЙ ФАЗЕ.</p><p className="mt-2 text-sm text-white/50">Экран обновится автоматически.</p></div>
          )}
        </section>
      )}

      {message && <p className="text-sm text-emerald-400">{message}</p>}
      {error && <p className="border border-red-500/30 bg-red-500/5 p-4 text-sm text-red-400">{error}</p>}
    </div>
  );
}
