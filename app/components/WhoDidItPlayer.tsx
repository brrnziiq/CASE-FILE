"use client";

import { useCallback, useEffect, useState } from "react";

type Current = {
  assigned?: boolean;
  waiting?: boolean;
  roundId?: string | null;
  question?: string | null;
  hasSubmitted?: boolean;
  phase?: string;
  currentRound?: number;
  totalRounds?: number;
  finished?: boolean;
};

type Entry = {
  id: string;
  text: string;
  situation: string;
  isOwn: boolean;
  author?: string | null;
  votes?: number | null;
};

type Voting = {
  phase: string;
  currentRound?: number;
  totalRounds?: number;
  hasVoted?: boolean;
  selectedEntryId?: string | null;
  revealed?: boolean;
  answers: Entry[];
};

export default function WhoDidItPlayer() {
  const [current, setCurrent] = useState<Current | null>(null);
  const [voting, setVoting] = useState<Voting | null>(null);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Локальный выбор нужен для мгновенной подсветки:
  // серверный ответ voting не всегда возвращает selectedEntryId.
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [selectedRound, setSelectedRound] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const [a, b] = await Promise.all([
        fetch("/api/games/who_did_it/current", { cache: "no-store" }),
        fetch("/api/games/who_did_it/voting", { cache: "no-store" }),
      ]);

      if (a.ok) setCurrent(await a.json());
      if (b.ok) setVoting(await b.json());
    } catch {
      setError("Проблемы с соединением.");
    }
  }, []);

  useEffect(() => {
    void load();

    const timer = window.setInterval(() => void load(), 1200);

    return () => window.clearInterval(timer);
  }, [load]);

  const roundNumber = voting?.currentRound ?? current?.currentRound ?? null;
  const phase = voting?.phase ?? current?.phase;

  useEffect(() => {
    if (roundNumber === null) return;

    if (selectedRound !== roundNumber) {
      setSelectedRound(roundNumber);
      setSelectedEntryId(null);
    }
  }, [roundNumber, selectedRound]);

  useEffect(() => {
    if (phase && phase !== "voting") {
      setSelectedEntryId(null);
    }
  }, [phase]);

  async function submitAnswer() {
    if (
      !current?.roundId ||
      !answer.trim() ||
      busy ||
      current.hasSubmitted
    ) return;

    setBusy(true);
    setError("");

    try {
      const res = await fetch("/api/games/who_did_it/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryId: current.roundId,
          answer: answer.trim(),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Не удалось отправить ответ.");
      }

      setMessage(data.message);
      setAnswer("");
      await load();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Ошибка отправки."
      );
    } finally {
      setBusy(false);
    }
  }

  async function vote(id: string) {
    if (busy || voting?.hasVoted || voting?.revealed) return;

    const previousSelection = selectedEntryId;

    // Подсвечиваем выбранную карточку сразу, не дожидаясь ответа сервера.
    setSelectedEntryId(id);
    setBusy(true);
    setError("");

    try {
      const res = await fetch("/api/games/who_did_it/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entryId: id }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Не удалось проголосовать.");
      }

      setMessage(data.message);
      setVoting((previous) =>
        previous
          ? { ...previous, hasVoted: true, selectedEntryId: id }
          : previous
      );
      await load();
    } catch (e) {
      setSelectedEntryId(previousSelection);
      setError(
        e instanceof Error ? e.message : "Ошибка голосования."
      );
    } finally {
      setBusy(false);
    }
  }

  if (
    current?.finished ||
    current?.phase === "finished" ||
    voting?.phase === "finished"
  ) {
    return (
      <section className="border border-white/10 bg-[#111] p-6">
        <p className="text-xs tracking-widest text-[#B7474C]">
          CASE FILE / WHO DID IT
        </p>
        <h1 className="mt-5 text-2xl font-black">
          ИГРА ЗАВЕРШЕНА.
        </h1>
        <p className="mt-3 text-sm text-white/50">
          Все три партии завершены. Смотри результаты на большом экране.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <section className="border border-white/10 bg-[#111] p-5">
        <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">
          CASE FILE / КТО ЭТО СДЕЛАЛ?
        </p>

        <p className="mt-3 text-xs tracking-widest text-white/40">
          ПАРТИЯ {current?.currentRound ?? voting?.currentRound ?? 1} / 3
        </p>

        {phase === "collecting_answers" && (
          <>
            <h2 className="mt-5 text-xl font-black">
              ТВОЁ ЗАДАНИЕ
            </h2>

            <p className="mt-4 text-lg font-semibold leading-relaxed">
              {current?.question ?? "Загружаем вопрос..."}
            </p>

            {current?.hasSubmitted ? (
              <p className="mt-5 text-sm text-emerald-400">
                ОТВЕТ ПРИНЯТ. ЖДЁМ ОСТАЛЬНЫХ ИГРОКОВ.
              </p>
            ) : (
              <>
                <textarea
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  maxLength={300}
                  rows={4}
                  placeholder="Напиши свой ответ..."
                  className="mt-5 w-full resize-none border border-white/15 bg-black p-4 text-white outline-none focus:border-[#B7474C]"
                />

                <div className="mt-2 flex justify-between text-xs text-white/35">
                  <span>До 300 символов</span>
                  <span>{answer.length}/300</span>
                </div>

                <button
                  onClick={submitAnswer}
                  disabled={!answer.trim() || busy}
                  className="mt-4 w-full bg-[#A43B40] px-5 py-4 text-sm font-bold disabled:opacity-40"
                >
                  {busy ? "ОТПРАВЛЯЕМ..." : "ОТПРАВИТЬ ОТВЕТ"}
                </button>
              </>
            )}
          </>
        )}

        {phase === "voting" && (
          <>
            <h2 className="mt-5 text-xl font-black">
              ВЫБЕРИ САМОЕ СМЕШНОЕ
            </h2>

            <p className="mt-2 text-sm text-white/50">
              Авторов пока не видно. За свой ответ голосовать нельзя.
            </p>

            <div className="mt-5 space-y-3">
              {(voting?.answers ?? []).map((item, i) => {
                const isSelected = selectedEntryId === item.id;

                return (
                  <button
                    key={item.id}
                    disabled={item.isOwn || voting?.hasVoted || busy}
                    onClick={() => vote(item.id)}
                    aria-pressed={isSelected}
                    className={`w-full border p-4 text-left transition-colors ${
                      item.isOwn
                        ? "border-white/5 opacity-35"
                        : "border-white/15 bg-black hover:border-[#B7474C]"
                    } ${
                      isSelected
                        ? "!border-2 !border-[#D77878] bg-[#2A1113] ring-2 ring-[#B7474C]/40"
                        : ""
                    }`}
                  >
                    <p className="text-[10px] tracking-widest text-[#D77878]">
                      СИТУАЦИЯ {String(i + 1).padStart(2, "0")}
                    </p>

                    <p className="mt-2 text-sm text-white/60">
                      {item.situation}
                    </p>

                    <p className="mt-4 text-lg font-semibold">
                      {item.text}
                    </p>

                    {item.isOwn && (
                      <p className="mt-3 text-xs text-white/35">
                        ТВОЙ ОТВЕТ
                      </p>
                    )}

                    {isSelected && (
                      <p className="mt-3 text-xs font-bold tracking-widest text-[#F08A8A]">
                        ✓ ТВОЙ ВЫБОР
                      </p>
                    )}
                  </button>
                );
              })}
            </div>

            {voting?.hasVoted && (
              <p className="mt-4 text-sm text-emerald-400">
                ГОЛОС ПРИНЯТ. ЖДЁМ ОСТАЛЬНЫХ.
              </p>
            )}
          </>
        )}

        {phase === "reveal" && (
          <>
            <h2 className="mt-5 text-xl font-black">
              А ТЕПЕРЬ РАСКРЫВАЕМ КАРТЫ
            </h2>

            <div className="mt-5 space-y-3">
              {(voting?.answers ?? []).map((item) => (
                <article
                  key={item.id}
                  className="border border-white/10 p-4"
                >
                  <p className="text-xs text-[#D77878]">
                    {item.situation}
                  </p>

                  <p className="mt-3 font-semibold">
                    {item.text}
                  </p>

                  <p className="mt-4 text-sm text-white/50">
                    АВТОР:{" "}
                    <b className="text-white">{item.author}</b>
                    {" · "}
                    {item.votes} голосов
                  </p>
                </article>
              ))}
            </div>
          </>
        )}

        {(!phase || phase === "waiting") && (
          <p className="mt-5 text-sm text-white/50">
            ОЖИДАЕМ НАЧАЛА ИГРЫ...
          </p>
        )}

        {message && (
          <p className="mt-4 text-sm text-emerald-400">
            {message}
          </p>
        )}

        {error && (
          <p className="mt-4 text-sm text-[#D77878]">
            {error}
          </p>
        )}
      </section>
    </div>
  );
}
