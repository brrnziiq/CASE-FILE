
"use client";

import { useEffect, useState } from "react";
import QuiplashResults from "../../components/QuiplashResults";
import ReturnToLobbyButton from "../../components/ReturnToLobbyButton";


type WhoDidItResult = {
  player_id: string;
  nickname: string;
  coins: number;
  awarded_now: number;
};

function WhoDidItResults({ code }: { code: string }) {
  const [results, setResults] = useState<WhoDidItResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isHost, setIsHost] = useState(false);
  const [returning, setReturning] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [resultsResponse, sessionResponse] = await Promise.all([
          fetch(`/api/games/who_did_it/results?code=${encodeURIComponent(code)}`, { cache: "no-store" }),
          fetch("/api/session", { cache: "no-store" }),
        ]);
        const resultsData = await resultsResponse.json();
        const sessionData = sessionResponse.ok ? await sessionResponse.json() : null;
        if (!resultsResponse.ok) throw new Error(resultsData.error || "Не удалось загрузить результаты.");
        if (active) {
          setResults(resultsData.results ?? []);
          setIsHost(sessionData?.authenticated === true && sessionData?.player?.role === "host");
          setError("");
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Ошибка загрузки результатов.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [code]);

  async function returnToLobby() {
    if (returning) return;
    setReturning(true);
    setError("");
    try {
      const response = await fetch("/api/rooms/transition", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Не удалось вернуться в лобби.");
      window.location.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка возврата в лобби.");
      setReturning(false);
    }
  }

  const winner = results[0];
  return (
    <section className="w-full max-w-5xl">
      <div className="text-center">
        <p className="text-xs tracking-[0.3em] text-[#B7474C]">CASE FILE / FINAL REPORT</p>
        <h1 className="mt-7 text-5xl font-black md:text-7xl">ДЕЛО ЗАКРЫТО.</h1>
        <p className="mt-5 text-sm tracking-widest text-white/40">ИТОГИ ТРЁХ ПАРТИЙ</p>
      </div>
      {loading ? (
        <p className="mt-10 text-center text-sm text-white/45">ПОДСЧИТЫВАЕМ РЕЗУЛЬТАТЫ...</p>
      ) : error && results.length === 0 ? (
        <p className="mt-10 border border-white/10 bg-[#111] p-6 text-center text-sm text-[#D77878]">{error}</p>
      ) : (
        <>
          {winner && (
            <div className="mt-10 border border-[#A43B40]/50 bg-[#A43B40]/10 p-8 text-center">
              <p className="text-[10px] tracking-[0.3em] text-[#D77878]">ПОБЕДИТЕЛЬ</p>
              <h2 className="mt-4 text-4xl font-black md:text-5xl">{winner.nickname}</h2>
              <p className="mt-3 text-xl font-bold text-[#D77878]">{winner.awarded_now} ОЧКОВ</p>
            </div>
          )}
          <div className="mt-8 border border-white/10 bg-[#111]">
            <div className="grid grid-cols-[55px_1fr_auto] border-b border-white/10 px-5 py-4 text-[9px] tracking-[0.2em] text-white/35 md:px-8">
              <span>МЕСТО</span><span>ИГРОК</span><span className="text-right">ОЧКИ</span>
            </div>
            {results.map((player, index) => (
              <div key={player.player_id} className="grid grid-cols-[55px_1fr_auto] items-center border-b border-white/5 px-5 py-5 last:border-0 md:px-8">
                <span className={`text-xl font-black ${index === 0 ? "text-[#D77878]" : "text-white/35"}`}>{String(index + 1).padStart(2, "0")}</span>
                <div><p className="font-bold">{player.nickname}</p><p className="mt-1 text-[9px] tracking-widest text-green-400">+{player.awarded_now} ЗА ЭТУ ИГРУ</p></div>
                <div className="text-right"><p className="text-lg font-black tabular-nums">{player.awarded_now}</p><p className="mt-1 text-[9px] text-white/35">{player.coins} МОНЕТ ВСЕГО</p></div>
              </div>
            ))}
          </div>
        </>
      )}
      {error && results.length > 0 && <p className="mt-4 text-center text-sm text-[#D77878]">{error}</p>}
      {isHost && (
        <div className="mt-10 text-center">
          <button onClick={returnToLobby} disabled={returning} className="border border-[#A43B40] bg-[#A43B40] px-8 py-4 text-xs font-black tracking-[0.2em] text-white transition hover:bg-[#8E3035] disabled:opacity-50">
            {returning ? "ВОЗВРАЩАЕМСЯ..." : "ВЕРНУТЬСЯ В ЛОББИ"}
          </button>
        </div>
      )}
      <p className="mt-8 text-center text-[9px] tracking-[0.25em] text-white/25">CASE FILE © 2026 — END OF REPORT</p>
    </section>
  );
}

type FibbageResult = {
  player_id: string;
  nickname: string;
  coins: number;
  awarded_now: number;
};

function FibbageResults({ code }: { code: string }) {
  const [results, setResults] = useState<FibbageResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadResults() {
      try {
        const response = await fetch(
          `/api/games/fibbage/results?code=${encodeURIComponent(code)}`,
          { cache: "no-store" }
        );
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Не удалось загрузить результаты.");
        }

        if (active) {
          setResults(data.results ?? []);
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Ошибка загрузки результатов.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadResults();
    return () => { active = false; };
  }, [code]);

  if (loading) {
    return (
      <section className="w-full max-w-4xl text-center">
        <p className="text-xs tracking-[0.3em] text-white/40">ПОДСЧИТЫВАЕМ РЕЗУЛЬТАТЫ...</p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="w-full max-w-4xl text-center">
        <p className="text-xs tracking-[0.3em] text-[#B7474C]">RESULTS / ERROR</p>
        <p className="mt-5 text-sm text-white/60">{error}</p>
      </section>
    );
  }

  const winner = results[0];

  return (
    <section className="w-full max-w-5xl">
      <div className="text-center">
        <p className="text-xs tracking-[0.35em] text-[#B7474C]">CASE FILE / FIBBAGE / FINAL REPORT</p>
        <h1 className="mt-7 text-5xl font-black tracking-tight md:text-7xl">ДЕЛО ЗАКРЫТО.</h1>
        <p className="mt-5 text-sm tracking-widest text-white/40">ИТОГИ РАССЛЕДОВАНИЯ</p>
      </div>

      {winner && (
        <div className="mt-12 border border-[#A43B40]/50 bg-[#A43B40]/10 p-8 text-center md:p-12">
          <p className="text-[10px] tracking-[0.3em] text-[#D77878]">ЛУЧШИЙ РЕЗУЛЬТАТ</p>
          <h2 className="mt-5 text-4xl font-black md:text-6xl">{winner.nickname}</h2>
          <p className="mt-5 text-2xl font-bold text-[#D77878]">{winner.awarded_now} POINTS</p>
        </div>
      )}

      <div className="mt-10 border border-white/10 bg-[#111111]">
        <div className="grid grid-cols-[60px_1fr_auto] border-b border-white/10 px-5 py-4 text-[9px] tracking-[0.2em] text-white/35 md:px-8">
          <span>МЕСТО</span><span>ИГРОК</span><span>ОЧКИ / МОНЕТЫ</span>
        </div>
        {results.map((player, index) => (
          <div key={player.player_id} className="grid grid-cols-[60px_1fr_auto] items-center border-b border-white/5 px-5 py-5 last:border-0 md:px-8">
            <span className={`text-xl font-black ${index === 0 ? "text-[#D77878]" : "text-white/35"}`}>{String(index + 1).padStart(2, "0")}</span>
            <div>
              <p className="font-bold">{player.nickname}</p>
              <p className="mt-1 text-[9px] tracking-widest text-green-400">+{player.awarded_now} ЗА ЭТУ ИГРУ</p>
            </div>
            <div className="text-right">
              <p className="text-lg font-black tabular-nums">{player.awarded_now}</p>
              <p className="mt-1 text-[9px] text-white/35">{player.coins} МОНЕТ</p>
            </div>
          </div>
        ))}
      </div>
      <ReturnToLobbyButton />
      <p className="mt-8 text-center text-[9px] tracking-[0.25em] text-white/25">CASE FILE © 2026 — END OF REPORT</p>
    </section>
  );
}


type AvitoResult = {
  player_id: string;
  nickname: string;
  awarded_now: number;
  coins: number;
};

function AvitoResults({ code }: { code: string }) {
  const [results, setResults] = useState<AvitoResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadResults() {
      try {
        const response = await fetch(
          `/api/games/avito/results?code=${encodeURIComponent(code)}`,
          { cache: "no-store" }
        );
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Не удалось загрузить результаты.");
        }

        if (active) {
          setResults(data.results ?? []);
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Ошибка загрузки результатов."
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
      <section className="w-full max-w-5xl text-center">
        <p className="text-xs tracking-[0.3em] text-white/40">
          ПОДСЧИТЫВАЕМ РЕЗУЛЬТАТЫ...
        </p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="w-full max-w-5xl text-center">
        <p className="text-xs tracking-[0.3em] text-[#B7474C]">
          AVITO / RESULTS ERROR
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
          CASE FILE / AVITO / FINAL REPORT
        </p>
        <h1 className="mt-7 text-5xl font-black tracking-tight md:text-7xl">
          ДЕЛО ЗАКРЫТО.
        </h1>
        <p className="mt-5 text-sm tracking-widest text-white/40">
          ИТОГИ ОБЪЯВЛЕНИЙ
        </p>
      </div>

      {winner && (
        <div className="mt-12 border border-[#A43B40]/50 bg-[#A43B40]/10 p-8 text-center md:p-12">
          <p className="text-[10px] tracking-[0.3em] text-[#D77878]">
            ПОБЕДИТЕЛЬ AVITO
          </p>
          <h2 className="mt-5 text-4xl font-black md:text-6xl">
            {winner.nickname}
          </h2>
          <p className="mt-5 text-2xl font-bold text-[#D77878]">
            +{winner.awarded_now} POINTS
          </p>
        </div>
      )}

      {results.length === 0 ? (
        <p className="mt-10 border border-white/10 bg-[#111111] p-8 text-center text-sm text-white/50">
          РЕЗУЛЬТАТЫ ПОКА НЕ НАЙДЕНЫ.
        </p>
      ) : (
        <div className="mt-10 border border-white/10 bg-[#111111]">
          <div className="grid grid-cols-[60px_1fr_auto] border-b border-white/10 px-5 py-4 text-[9px] tracking-[0.2em] text-white/35 md:px-8">
            <span>МЕСТО</span>
            <span>ИГРОК</span>
            <span className="text-right">ОЧКИ</span>
          </div>
          {results.map((player, index) => (
            <div
              key={player.player_id}
              className="grid grid-cols-[60px_1fr_auto] items-center border-b border-white/5 px-5 py-5 last:border-0 md:px-8"
            >
              <span
                className={`text-xl font-black ${
                  index === 0 ? "text-[#D77878]" : "text-white/35"
                }`}
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <div>
                <p className="font-bold">{player.nickname}</p>
                <p className="mt-1 text-[9px] tracking-widest text-green-400">
                  +{player.awarded_now} ЗА ЭТУ ИГРУ
                </p>
              </div>
              <div className="text-right">
                <p className="text-lg font-black tabular-nums">
                  {player.awarded_now}
                </p>
                <p className="mt-1 text-[9px] text-white/35">
                  {player.coins} МОНЕТ
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      <ReturnToLobbyButton />

      <p className="mt-8 text-center text-[9px] tracking-[0.25em] text-white/25">
        CASE FILE © 2026 — END OF REPORT
      </p>
    </section>
  );
}

type ConnectionStatus = "online" | "no_connection" | "offline";

type Player = {
  id: string;
  nickname: string;
  role: string;
  is_ready: boolean;
  is_playing: boolean;
  connection_status: ConnectionStatus;
};

type GameId = "quiplash" | "who_did_it" | "fibbage" | "avito";

type Room = {
  room_code: string;
  status: string;
  max_players: number;
  selected_game: GameId | null;
};

type LobbyData = {
  success: boolean;
  room: Room;
  players: Player[];
  playerCount: number;
};

type GameAnswer = {
  id: string;
  text: string;
  title?: string;
  description?: string;
  author?: string;
  voters?: string[];
  isCorrect?: boolean;
  votesCount?: number;
  votes?: number;
  situation?: string | null;
  isOwn?: boolean;
};

type GameState = {
  active: boolean;
  phase: string;
  currentRound?: number;
  totalRounds?: number;
  currentPairOrder?: number;
  totalPairs?: number;
  answeredPairs?: number;
  answerTimer?: {
    duration: number;
    remaining: number;
    expired: boolean;
  };
  votingTimer?: {
    duration: number;
    remaining: number;
  };
  question?: string;
  answers?: GameAnswer[];
  votesReceived?: number;
  votesRequired?: number;
  submittedAnswers?: number;
  requiredAnswers?: number;
  correctAnswer?: string | null;
  explanation?: string | null;
  imageUrl?: string;
  imagePath?: string;
  error?: string;
};

const games: {
  id: GameId;
  number: string;
  name: string;
  description: string;
  rules: string;
  minPlayers: number;
}[] = [
  {
    id: "quiplash",
    number: "01",
    name: "QUIPLASH",
    description:
      "Два игрока отвечают на один вопрос. Остальные выбирают самый смешной ответ.",
    rules:
      "Два участника получают одинаковый вопрос и придумывают ответы. Остальные игроки голосуют за самый смешной.",
    minPlayers: 4,
  },
  {
    id: "who_did_it",
    number: "02",
    name: "КТО ЭТО СДЕЛАЛ?",
    description:
      "Смешивайте анонимные ответы с неожиданными ситуациями и выбирайте самые смешные сочетания.",
    rules:
      "Каждый игрок отвечает на случайный вопрос. Затем ответы анонимно соединяются с контекстами. Все голосуют за самое смешное сочетание, после чего раскрываются авторы.",
    minPlayers: 4,
  },
  {
    id: "fibbage",
    number: "03",
    name: "FIBBAGE",
    description:
      "Придумывайте убедительную ложь и пытайтесь найти настоящий факт.",
    rules:
      "Игроки придумывают ложные варианты ответа на вопрос с пропуском.",
    minPlayers: 4,
  },
  {
    id: "avito",
    number: "04",
    name: "ОБЪЯВЛЕНИЕ НА АВИТО",
    description:
      "Создавайте абсурдные объявления о продаже фотографий друзей.",
    rules:
      "Участники создают смешные объявления по фотографиям друзей.",
    minPlayers: 4,
  },
];

const connectionLabels: Record<ConnectionStatus, string> = {
  online: "ОНЛАЙН",
  no_connection: "НЕТ СВЯЗИ",
  offline: "НЕ В СЕТИ",
};

const connectionColors: Record<ConnectionStatus, string> = {
  online: "bg-green-400",
  no_connection: "bg-yellow-400",
  offline: "bg-white/25",
};

export default function PublicScreenClient({
  code: roomCode,
}: {
  code: string;
}) {
  const code = roomCode.toUpperCase();

  const [room, setRoom] = useState<Room | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState("");
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [visibleAnswers, setVisibleAnswers] = useState(0);

  // Загружаем состояние комнаты и игры.
  useEffect(() => {
    if (!code) return;

    let active = true;

    async function loadRoom() {
      try {
        const response = await fetch(
          `/api/rooms/${encodeURIComponent(code)}`,
          { cache: "no-store" }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Не удалось загрузить комнату.");
        }

        if (!active) return;

        const lobby = data as LobbyData;

        setRoom(lobby.room);
        setPlayers(lobby.players);
        setError("");

        setLastUpdated(
          new Date().toLocaleTimeString("ru-RU", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })
        );

        if (
          ["in_progress", "results", "finished"].includes(lobby.room.status) &&
          lobby.room.selected_game === "quiplash"
        ) {
          const stateResponse = await fetch(
            `/api/games/quiplash/state/${encodeURIComponent(code)}`,
            { cache: "no-store" }
          );

          const stateData = await stateResponse.json();

          if (active && stateResponse.ok) {
            setGameState(stateData);
          }
        } else if (
          ["in_progress", "results", "finished"].includes(lobby.room.status) &&
          lobby.room.selected_game === "fibbage"
        ) {
          const stateResponse = await fetch(
            `/api/games/fibbage/state/${encodeURIComponent(code)}`,
            { cache: "no-store" }
          );

          const stateData = await stateResponse.json();

          if (active && stateResponse.ok) {
            setGameState(stateData);
          }
        } else if (
          ["in_progress", "results", "finished"].includes(lobby.room.status) &&
          lobby.room.selected_game === "avito"
        ) {
          const stateResponse = await fetch(
            `/api/games/avito/state/${encodeURIComponent(code)}`,
            { cache: "no-store" }
          );

          const stateData = await stateResponse.json();

          if (active && stateResponse.ok) {
            setGameState(stateData);
          }
        } else if (
          ["in_progress", "results", "finished"].includes(lobby.room.status) &&
          lobby.room.selected_game === "who_did_it"
        ) {
          const stateResponse = await fetch(
            `/api/games/who_did_it/state/${encodeURIComponent(code)}`,
            { cache: "no-store" }
          );
          const stateData = await stateResponse.json();
          if (active && stateResponse.ok) setGameState(stateData);
        } else if (active) {
          setGameState(null);
        }
      } catch (err) {
        if (!active) return;

        setError(
          err instanceof Error ? err.message : "Ошибка соединения."
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadRoom();

    const interval = window.setInterval(() => {
      void loadRoom();
    }, 1200);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [code]);

  // Последовательное появление двух ответов.
  useEffect(() => {
    setVisibleAnswers(0);

    if (
      gameState?.phase !== "presenting" ||
      !gameState.answers?.length
    ) {
      return;
    }

    const first = window.setTimeout(() => {
      setVisibleAnswers(1);
    }, 1800);

    const second = window.setTimeout(() => {
      setVisibleAnswers(2);
    }, 3600);

    return () => {
      window.clearTimeout(first);
      window.clearTimeout(second);
    };
  }, [
    gameState?.phase,
    gameState?.currentRound,
    gameState?.currentPairOrder,
    gameState?.answers,
  ]);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-black text-white">
        <p className="text-xs tracking-[0.3em] text-white/50">
          ОТКРЫВАЕМ АРХИВ...
        </p>
      </main>
    );
  }

  if (error || !room) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-black px-6 text-center text-white">
        <p className="text-xs tracking-[0.3em] text-[#B7474C]">
          ACCESS DENIED
        </p>
        <h1 className="mt-5 text-4xl font-black">
          ДЕЛО НЕ НАЙДЕНО.
        </h1>
        <p className="mt-4 text-sm text-white/50">
          {error || "Проверьте код комнаты."}
        </p>
      </main>
    );
  }

  const onlineCount = players.filter(
    (player) => player.connection_status === "online"
  ).length;

  const playingPlayers = players.filter((player) => player.is_playing);
  const readyPlayers = playingPlayers.filter((player) => player.is_ready);

  const selectedGame = games.find(
    (game) => game.id === room.selected_game
  );

  const allReady =
    !!selectedGame &&
    playingPlayers.length >= selectedGame.minPlayers &&
    readyPlayers.length === playingPlayers.length;

  // ИГРОВОЙ ЭКРАН «КТО ЭТО СДЕЛАЛ?»
  if (
    ["in_progress", "results", "finished"].includes(room.status) &&
    room.selected_game === "who_did_it"
  ) {
    const state = gameState;
    const phase = state?.phase;
    const answers = state?.answers ?? [];
    const timer = phase === "voting" ? state?.votingTimer : state?.answerTimer;
    const timerPercent = timer?.duration
      ? Math.max(0, Math.min(100, (timer.remaining / timer.duration) * 100))
      : 0;

    return (
      <main className="flex min-h-screen flex-col bg-black px-6 py-8 text-white md:px-12 md:py-10">
        <header className="flex items-center justify-between border-b border-white/10 pb-6">
          <div>
            <div className="text-xl font-black tracking-[0.2em]">CASE FILE<span className="text-[#B7474C]">.</span></div>
            <p className="mt-2 text-[9px] tracking-[0.25em] text-white/35">КТО ЭТО СДЕЛАЛ? / PUBLIC SCREEN</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] tracking-widest text-green-400">LIVE GAME</p>
            <p className="mt-2 text-xs text-white/40">ROOM {code}</p>
          </div>
        </header>

        <div className="flex flex-1 flex-col items-center justify-center py-10">
          {!state && <p className="text-sm tracking-widest text-white/40">СИНХРОНИЗИРУЕМ ИГРУ...</p>}

          {phase === "collecting_answers" && (
            <section className="w-full max-w-4xl text-center">
              <p className="text-xs tracking-[0.3em] text-[#B7474C]">BATCH {state?.currentRound ?? 1} / 3</p>
              <h1 className="mt-8 text-5xl font-black md:text-7xl">ПРИДУМЫВАЕМ.</h1>
              <p className="mt-5 text-sm text-white/50">Каждый отвечает на свой вопрос. Ответы скоро появятся в неожиданных контекстах.</p>
              <div className="mt-12 border border-white/10 bg-[#111111] p-8">
                <p className="text-5xl font-black tabular-nums">{state?.submittedAnswers ?? 0}<span className="text-white/30">/{state?.requiredAnswers ?? players.filter(p => p.is_playing).length}</span></p>
                <p className="mt-3 text-[10px] tracking-[0.2em] text-white/40">ОТВЕТОВ ПОЛУЧЕНО</p>
                <div className="mx-auto mt-7 h-2 max-w-xl overflow-hidden bg-white/10"><div className="h-full bg-[#A43B40] transition-all" style={{width: `${state?.requiredAnswers ? Math.min(100, ((state.submittedAnswers ?? 0) / state.requiredAnswers) * 100) : 0}%`}} /></div>
                {timer && <div className="mx-auto mt-8 max-w-xl text-left"><div className="mb-3 flex justify-between text-[10px] tracking-widest text-white/45"><span>ВРЕМЯ НА ОТВЕТЫ</span><span>{Math.ceil(timer.remaining / 1000)} СЕК</span></div><div className="h-1.5 bg-white/10"><div className="h-full bg-[#A43B40]" style={{width: `${timerPercent}%`}} /></div></div>}
              </div>
            </section>
          )}

          {phase === "voting" && (
            <section className="w-full max-w-6xl text-center">
              <p className="text-xs tracking-[0.3em] text-[#B7474C]">BATCH {state?.currentRound ?? 1} / 3 · VOTING</p>
              <h1 className="mt-8 text-5xl font-black md:text-7xl">ЧТО СМЕШНЕЕ?</h1>
              <p className="mt-4 text-sm text-white/50">Выбирайте лучшее сочетание на своих телефонах. Авторы скрыты.</p>
              {timer && <div className="mx-auto mt-8 max-w-md"><p className="mb-2 text-2xl font-black tabular-nums">{Math.ceil(timer.remaining / 1000)} СЕК</p><div className="h-2 bg-white/10"><div className="h-full bg-[#A43B40] transition-all" style={{width: `${timerPercent}%`}} /></div></div>}
              <div className="mt-10 grid gap-4 text-left md:grid-cols-2">
                {answers.map((answer, index) => (
                  <article key={answer.id} className="border border-white/10 bg-[#111111] p-6 md:p-7">
                    <p className="text-[10px] tracking-[0.2em] text-[#D77878]">СОЧЕТАНИЕ {String(index + 1).padStart(2, "0")}</p>
                    <p className="mt-4 text-xs font-bold uppercase tracking-widest text-white/40">{answer.situation ?? "СИТУАЦИЯ"}</p>
                    <p className="mt-4 whitespace-pre-wrap text-xl font-bold leading-relaxed md:text-2xl">«{answer.text}»</p>
                  </article>
                ))}
              </div>
              <p className="mt-8 text-sm text-white/45">ПРОГОЛОСОВАЛИ: {state?.votesReceived ?? 0} / {state?.votesRequired ?? players.filter(p => p.is_playing).length}</p>
            </section>
          )}

          {phase === "reveal" && (
            <section className="w-full max-w-6xl text-center">
              <p className="text-xs tracking-[0.3em] text-[#B7474C]">BATCH {state?.currentRound ?? 1} / 3 · REVEAL</p>
              <h1 className="mt-8 text-5xl font-black md:text-7xl">А ВОТ И АВТОРЫ.</h1>
              <div className="mt-10 grid gap-4 text-left md:grid-cols-2">
                {answers.map((answer, index) => (
                  <article key={answer.id} className="border border-[#A43B40]/40 bg-[#111111] p-6 md:p-7">
                    <p className="text-[10px] tracking-[0.2em] text-[#D77878]">СОЧЕТАНИЕ {String(index + 1).padStart(2, "0")}</p>
                    <p className="mt-4 text-xs font-bold uppercase tracking-widest text-white/40">{answer.situation}</p>
                    <p className="mt-4 whitespace-pre-wrap text-xl font-bold leading-relaxed">«{answer.text}»</p>
                    <div className="mt-6 border-t border-white/10 pt-4"><p className="text-[9px] tracking-widest text-white/40">АВТОР</p><p className="mt-2 text-xl font-black">{answer.author ?? "Игрок"}</p></div>
                    <p className="mt-4 text-sm font-bold text-[#D77878]">{answer.votes ?? answer.voters?.length ?? 0} ГОЛОСОВ</p>
                    {!!answer.voters?.length && <div className="mt-3 flex flex-wrap gap-2">{answer.voters.map((voter, i) => <span key={`${answer.id}-${i}`} className="border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/60">{voter}</span>)}</div>}
                  </article>
                ))}
              </div>
              <p className="mt-8 text-xs tracking-widest text-white/35">СЛЕДУЮЩАЯ ПАРТИЯ НАЧНЁТСЯ АВТОМАТИЧЕСКИ</p>
            </section>
          )}

          {phase === "finished" && <WhoDidItResults code={code} />}
          {phase === "waiting" && <p className="text-sm text-white/40">ОЖИДАЕМ НАЧАЛА ИГРЫ...</p>}
        </div>
        <footer className="border-t border-white/10 pt-5 text-[9px] tracking-[0.2em] text-white/25">CASE FILE © 2026 — CONFIDENTIAL</footer>
      </main>
    );
  }

  // ИГРОВОЙ ЭКРАН QUIPLASH
  if (
    ["in_progress", "results", "finished"].includes(room.status) &&
    room.selected_game === "quiplash"
  ) {
    const state = gameState;

    return (
      <main className="flex min-h-screen flex-col bg-black px-6 py-8 text-white md:px-12 md:py-10">
        <header className="flex items-center justify-between border-b border-white/10 pb-6">
          <div>
            <div className="text-xl font-black tracking-[0.2em]">
              CASE FILE<span className="text-[#B7474C]">.</span>
            </div>
            <p className="mt-2 text-[9px] tracking-[0.25em] text-white/35">
              QUIPLASH / PUBLIC SCREEN
            </p>
          </div>

          <div className="text-right">
            <p className="text-[10px] tracking-widest text-green-400">
              LIVE GAME
            </p>
            <p className="mt-2 text-xs text-white/40">
              ROOM {code}
            </p>
          </div>
        </header>

        <div className="flex flex-1 flex-col items-center justify-center py-12">
          {!state && (
            <p className="text-sm tracking-widest text-white/40">
              СИНХРОНИЗИРУЕМ ИГРУ...
            </p>
          )}

          {state?.phase === "collecting_answers" && (
            <section className="w-full max-w-4xl text-center">
              <p className="text-xs tracking-[0.3em] text-[#B7474C]">
                QUIPLASH / ANSWER COLLECTION
              </p>

              <h1 className="mt-8 text-5xl font-black md:text-7xl">
                ПРИДУМЫВАЕМ.
              </h1>

              <p className="mt-5 text-sm text-white/50">
                Все пары отправляют свои ответы.
              </p>

              <div className="mt-12 border border-white/10 bg-[#111111] p-8">
                <p className="text-5xl font-black tabular-nums">
                  {state.answeredPairs ?? 0}
                  <span className="text-white/30">
                    /{state.totalPairs ?? 0}
                  </span>
                </p>
                <p className="mt-3 text-xs tracking-[0.2em] text-white/40">
                  ПАР ЗАВЕРШИЛИ ОТВЕТЫ
                </p>

                <div className="mx-auto mt-7 h-1.5 max-w-xl overflow-hidden bg-white/10">
                  <div
                    className="h-full bg-[#A43B40] transition-all duration-500"
                    style={{
                      width: `${
                        state.totalPairs
                          ? ((state.answeredPairs ?? 0) /
                              state.totalPairs) *
                            100
                          : 0
                      }%`,
                    }}
                  />
                </div>

                <div className="mx-auto mt-8 max-w-xl text-left">
                  <div className="mb-3 flex items-center justify-between text-[10px] tracking-[0.2em] text-white/45">
                    <span>ВРЕМЯ НА ОТВЕТЫ</span>
                    <span className="text-sm font-bold tabular-nums text-white">
                      {Math.ceil((state.answerTimer?.remaining ?? 0) / 1000)} СЕК
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden bg-white/10">
                    <div
                      className="h-full bg-[#A43B40] transition-[width] duration-1000 ease-linear"
                      style={{
                        width: `${
                          state.answerTimer?.duration
                            ? Math.max(0, Math.min(100, (state.answerTimer.remaining / state.answerTimer.duration) * 100))
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </section>
          )}

          {state?.phase === "presenting" && (
            <section className="w-full max-w-5xl text-center">
              <div className="flex justify-center gap-5 text-[10px] tracking-[0.2em] text-white/40">
                <span>ЦИКЛ {state.currentRound} / {state.totalRounds}</span>
                <span>·</span>
                <span>ПАРА {state.currentPairOrder} / {state.totalPairs}</span>
              </div>

              <p className="mt-12 text-xs tracking-[0.3em] text-[#B7474C]">
                ВОПРОС ДЛЯ УЧАСТНИКОВ
              </p>

              <h1 className="mt-6 text-4xl font-black leading-tight md:text-6xl">
                {state.question}
              </h1>

              <div className="mt-14 grid gap-5 md:grid-cols-2">
                {[0, 1].map((index) => {
                  const answer = state.answers?.[index];

                  const visible = visibleAnswers > index;

                  return (
                    <div
                      key={index}
                      className={`flex min-h-48 items-center justify-center border p-7 transition-all duration-700 ${
                        visible
                          ? "translate-y-0 border-[#A43B40]/50 bg-[#A43B40]/10 opacity-100"
                          : "translate-y-4 border-white/10 bg-[#111111] opacity-0"
                      }`}
                    >
                      {visible && (
                        <div>
                          <p className="mb-5 text-[10px] tracking-[0.25em] text-[#B7474C]">
                            ОТВЕТ {index + 1}
                          </p>
                          {answer ? (
                            <p className="text-2xl font-bold leading-relaxed md:text-3xl">
                              {answer.text}
                            </p>
                          ) : (
                            <p className="text-lg font-bold tracking-[0.12em] text-white/35 md:text-xl">
                              ОТВЕТ НЕ ПОСТУПИЛ
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <p className="mt-10 text-[10px] tracking-[0.2em] text-white/30">
                АВТОРЫ ПОКА НЕ РАСКРЫВАЮТСЯ
              </p>
            </section>
          )}

          {state?.phase === "voting" && (
            <section className="w-full max-w-5xl text-center">
              <p className="text-xs tracking-[0.3em] text-[#B7474C]">
                QUIPLASH / VOTING
              </p>

              <div className="mt-5 flex justify-center gap-5 text-[10px] tracking-[0.2em] text-white/40">
                <span>ЦИКЛ {state.currentRound} / {state.totalRounds}</span>
                <span>·</span>
                <span>ПАРА {state.currentPairOrder} / {state.totalPairs}</span>
              </div>

              <h1 className="mt-8 text-4xl font-black md:text-6xl">
                КТО СМЕШНЕЕ?
              </h1>

              <p className="mt-4 text-sm text-white/45">
                Голосуйте на своих телефонах.
              </p>

              <h2 className="mt-10 text-2xl font-bold leading-relaxed md:text-3xl">
                {state.question}
              </h2>

              <div className="mt-10 grid gap-5 md:grid-cols-2">
                {(state.answers ?? []).map((answer, index) => (
                  <div
                    key={answer.id}
                    className="flex min-h-48 flex-col items-center justify-center border border-[#A43B40]/40 bg-[#111111] p-7"
                  >
                    <p className="mb-5 text-[10px] tracking-[0.25em] text-[#B7474C]">
                      ОТВЕТ {index + 1}
                    </p>
                    <p className="text-2xl font-bold leading-relaxed md:text-3xl">
                      {answer.text}
                    </p>
                  </div>
                ))}
              </div>

              <p className="mt-10 text-sm text-white/50">
                ГОЛОСОВ: {state.votesReceived ?? 0} / {state.votesRequired ?? 0}
              </p>

              <p className="mt-3 text-[10px] tracking-[0.2em] text-white/30">
                АВТОРЫ СКРЫТЫ ДО ЗАВЕРШЕНИЯ ГОЛОСОВАНИЯ
              </p>
            </section>
          )}

          {state?.phase === "reveal" && (
            <section className="w-full max-w-5xl text-center">
              <p className="text-xs tracking-[0.3em] text-[#B7474C]">
                QUIPLASH / REVEAL
              </p>

              <div className="mt-5 flex justify-center gap-5 text-[10px] tracking-[0.2em] text-white/40">
                <span>ЦИКЛ {state.currentRound} / {state.totalRounds}</span>
                <span>·</span>
                <span>ПАРА {state.currentPairOrder} / {state.totalPairs}</span>
              </div>

              <h1 className="mt-8 text-4xl font-black md:text-6xl">
                РАСКРЫТИЕ.
              </h1>

              <h2 className="mt-6 text-xl font-bold text-white/70">
                {state.question}
              </h2>

              <div className="mt-10 grid gap-5 md:grid-cols-2">
                {(state.answers ?? []).map((answer, index) => (
                  <div
                    key={answer.id}
                    className="border border-[#A43B40]/50 bg-[#111111] p-7 text-left"
                  >
                    <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">
                      ОТВЕТ {index + 1}
                    </p>

                    <p className="mt-5 text-2xl font-bold leading-relaxed">
                      {answer.text}
                    </p>

                    <div className="mt-7 border-t border-white/10 pt-5">
                      <p className="text-[10px] tracking-[0.2em] text-white/40">
                        АВТОР
                      </p>
                      <p className="mt-2 text-xl font-black">
                        {answer.author}
                      </p>
                    </div>

                    <div className="mt-6 border-t border-white/10 pt-5">
                      <p className="text-[10px] tracking-[0.2em] text-white/40">
                        ПРОГОЛОСОВАЛИ
                      </p>

                      {answer.voters?.length ? (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {answer.voters.map((voter, voterIndex) => (
                            <span
                              key={`${answer.id}-${voterIndex}`}
                              className="border border-white/10 bg-white/5 px-3 py-2 text-xs"
                            >
                              {voter}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-3 text-sm text-white/30">
                          За этот ответ никто не проголосовал.
                        </p>
                      )}
                    </div>

                    <p className="mt-6 text-sm font-bold text-[#D77878]">
                      {answer.voters?.length ?? 0} ГОЛОСОВ
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {state?.phase === "finished" && (
            <QuiplashResults code={code} />
          )}

          {state?.phase === "waiting" && (
            <p className="text-sm text-white/40">
              ОЖИДАЕМ НАЧАЛА ИГРЫ...
            </p>
          )}
        </div>

        <footer className="border-t border-white/10 pt-5 text-[9px] tracking-[0.2em] text-white/25">
          CASE FILE © 2026 — CONFIDENTIAL
        </footer>
      </main>
    );
  }

  // ИГРОВОЙ ЭКРАН FIBBAGE
  if (
    ["in_progress", "results", "finished"].includes(room.status) &&
    room.selected_game === "fibbage"
  ) {
    const state = gameState;

    return (
      <main className="flex min-h-screen flex-col bg-black px-6 py-8 text-white md:px-12 md:py-10">
        <header className="flex items-center justify-between border-b border-white/10 pb-6">
          <div>
            <div className="text-xl font-black tracking-[0.2em]">
              CASE FILE<span className="text-[#B7474C]">.</span>
            </div>
            <p className="mt-2 text-[9px] tracking-[0.25em] text-white/35">
              FIBBAGE / PUBLIC SCREEN
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] tracking-widest text-green-400">LIVE GAME</p>
            <p className="mt-2 text-xs text-white/40">ROOM {code}</p>
          </div>
        </header>

        <div className="flex flex-1 flex-col items-center justify-center py-12">
          {!state && (
            <p className="text-sm tracking-widest text-white/40">СИНХРОНИЗИРУЕМ ИГРУ...</p>
          )}

          {state?.phase === "collecting_answers" && (
            <section className="w-full max-w-4xl text-center">
              <p className="text-xs tracking-[0.3em] text-[#B7474C]">FIBBAGE / ANSWER COLLECTION</p>
              <div className="mt-5 text-[10px] tracking-[0.2em] text-white/40">
                РАУНД {state.currentRound} / {state.totalRounds}
              </div>
              <h1 className="mt-8 text-5xl font-black md:text-7xl">ПРИДУМЫВАЕМ ЛОЖЬ.</h1>
              <p className="mt-5 text-sm text-white/50">
                Игроки придумывают правдоподобные варианты ответа.
              </p>
              <div className="mt-12 border border-white/10 bg-[#111111] p-8">
                <h2 className="text-3xl font-bold leading-relaxed md:text-5xl">{state.question}</h2>
                <div className="mt-10">
                  <p className="text-4xl font-black tabular-nums">
                    {state.submittedAnswers ?? 0}
                    <span className="text-white/30">/{state.requiredAnswers ?? 0}</span>
                  </p>
                  <p className="mt-3 text-[10px] tracking-[0.2em] text-white/40">ОТВЕТОВ ПОЛУЧЕНО</p>
                </div>
              </div>
            </section>
          )}

          {state?.phase === "voting" && (
            <section className="w-full max-w-5xl text-center">
              <p className="text-xs tracking-[0.3em] text-[#B7474C]">FIBBAGE / VOTING</p>
              <div className="mt-5 text-[10px] tracking-[0.2em] text-white/40">
                РАУНД {state.currentRound} / {state.totalRounds}
              </div>
              <h1 className="mt-8 text-5xl font-black md:text-7xl">НАЙДИТЕ ПРАВДУ.</h1>
              <h2 className="mt-6 text-2xl font-bold leading-relaxed md:text-4xl">{state.question}</h2>
              <p className="mt-8 text-sm text-white/50">Голосуйте на своих телефонах.</p>
              <div className="mt-10 grid gap-4 text-left md:grid-cols-2">
                {(state.answers ?? []).map((answer, index) => (
                  <article
                    key={answer.id}
                    className="flex min-h-28 items-center gap-5 border border-white/10 bg-[#111111] p-6"
                  >
                    <span className="text-2xl font-black text-[#D77878]">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <p className="text-lg font-bold leading-relaxed md:text-xl">
                      {answer.text}
                    </p>
                  </article>
                ))}
              </div>
              <div className="mt-8 border border-white/10 bg-[#111111] p-8">
                <p className="text-4xl font-black tabular-nums">
                  {state.votesReceived ?? 0}
                  <span className="text-white/30">/{state.votesRequired ?? 0}</span>
                </p>
                <p className="mt-3 text-[10px] tracking-[0.2em] text-white/40">ГОЛОСОВ ПОЛУЧЕНО</p>
              </div>
              <p className="mt-8 text-[10px] tracking-[0.2em] text-white/30">
                ПРАВИЛЬНЫЙ ОТВЕТ И АВТОРЫ ПОКА СКРЫТЫ
              </p>
            </section>
          )}

          {state?.phase === "reveal" && (
            <section className="w-full max-w-6xl text-center">
              <p className="text-xs tracking-[0.3em] text-[#B7474C]">FIBBAGE / REVEAL</p>
              <div className="mt-5 text-[10px] tracking-[0.2em] text-white/40">
                РАУНД {state.currentRound} / {state.totalRounds}
              </div>
              <h1 className="mt-8 text-5xl font-black md:text-7xl">ВОТ ЭТО ПОВОРОТ.</h1>
              <h2 className="mt-6 text-2xl font-bold leading-relaxed md:text-4xl">{state.question}</h2>
              {state.correctAnswer && (
                <div className="mx-auto mt-8 max-w-3xl border border-green-500/40 bg-green-500/10 p-6">
                  <p className="text-[10px] tracking-[0.25em] text-green-400">ПРАВИЛЬНЫЙ ОТВЕТ</p>
                  <p className="mt-3 text-2xl font-black md:text-3xl">{state.correctAnswer}</p>
                  {state.explanation && (
                    <p className="mt-4 text-sm leading-7 text-white/60">{state.explanation}</p>
                  )}
                </div>
              )}
              <div className="mt-10 grid gap-4 md:grid-cols-2">
                {(state.answers ?? []).map((answer) => (
                  <div
                    key={answer.id}
                    className={`border p-6 text-left ${
                      answer.isCorrect
                        ? "border-green-500/50 bg-green-500/10"
                        : "border-white/10 bg-[#111111]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4">
                      <p className="text-[10px] tracking-[0.2em] text-[#D77878]">
                        {answer.isCorrect ? "НАСТОЯЩИЙ ФАКТ" : "ВЕРСИЯ ИГРОКА"}
                      </p>
                      <p className="text-sm font-bold text-white/60">{answer.votesCount ?? 0} ГОЛОСОВ</p>
                    </div>
                    <p className="mt-5 text-xl font-bold leading-relaxed md:text-2xl">{answer.text}</p>
                    <p className="mt-5 border-t border-white/10 pt-4 text-xs text-white/45">
                      {answer.isCorrect ? "ПРАВИЛЬНЫЙ ОТВЕТ" : `АВТОР: ${answer.author ?? "Игрок"}`}
                    </p>
                    {answer.voters && answer.voters.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {answer.voters.map((voter, index) => (
                          <span
                            key={`${answer.id}-${index}`}
                            className="border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/70"
                          >
                            {voter}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {state?.phase === "finished" && <FibbageResults code={code} />}

          {state?.phase === "waiting" && (
            <p className="text-sm text-white/40">ОЖИДАЕМ НАЧАЛА ИГРЫ...</p>
          )}
        </div>

        <footer className="border-t border-white/10 pt-5 text-[9px] tracking-[0.2em] text-white/25">
          CASE FILE © 2026 — CONFIDENTIAL
        </footer>
      </main>
    );
  }

  // ИГРОВОЙ ЭКРАН AVITO
  if (
    ["in_progress", "results", "finished"].includes(room.status) &&
    room.selected_game === "avito"
  ) {
    const state = gameState;

    return (
      <main className="flex min-h-screen flex-col bg-black px-6 py-8 text-white md:px-12 md:py-10">
        <header className="flex items-center justify-between border-b border-white/10 pb-6">
          <div>
            <div className="text-xl font-black tracking-[0.2em]">
              CASE FILE<span className="text-[#B7474C]">.</span>
            </div>
            <p className="mt-2 text-[9px] tracking-[0.25em] text-white/35">
              AVITO / PUBLIC SCREEN
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] tracking-widest text-green-400">LIVE GAME</p>
            <p className="mt-2 text-xs text-white/40">ROOM {code}</p>
          </div>
        </header>

        <div className="flex flex-1 flex-col items-center justify-center py-12">
          {!state && (
            <p className="text-sm tracking-widest text-white/40">
              СИНХРОНИЗИРУЕМ ИГРУ...
            </p>
          )}

          {state?.phase === "collecting_answers" && (
            <section className="w-full max-w-5xl text-center">
              <p className="text-xs tracking-[0.3em] text-[#B7474C]">
                AVITO / ANSWER COLLECTION
              </p>
              <p className="mt-5 text-[10px] tracking-[0.2em] text-white/40">
                ОБЪЯВЛЕНИЕ {state.currentRound ?? 1} / {state.totalRounds ?? 12}
              </p>
              <h1 className="mt-8 text-5xl font-black md:text-7xl">
                СОЗДАЙТЕ ОБЪЯВЛЕНИЕ.
              </h1>
              <p className="mt-5 text-sm text-white/50">
                Придумайте заголовок и описание к фотографии на своих телефонах.
              </p>
              {state.imageUrl && (
                <img
                  src={state.imageUrl}
                  alt="Фотография для объявления"
                  className="mx-auto mt-10 max-h-[520px] w-full border border-white/10 bg-[#111111] object-contain"
                />
              )}
              <div className="mt-8 border border-white/10 bg-[#111111] p-8">
                <p className="text-4xl font-black tabular-nums">
                  {state.submittedAnswers ?? 0}
                  <span className="text-white/30">/{state.requiredAnswers ?? 0}</span>
                </p>
                <p className="mt-3 text-[10px] tracking-[0.2em] text-white/40">
                  ОБЪЯВЛЕНИЙ ПОЛУЧЕНО
                </p>
              </div>
            </section>
          )}

          {state?.phase === "voting" && (
            <section className="w-full max-w-6xl text-center">
              <p className="text-xs tracking-[0.3em] text-[#B7474C]">
                AVITO / VOTING
              </p>
              <p className="mt-5 text-[10px] tracking-[0.2em] text-white/40">
                ОБЪЯВЛЕНИЕ {state.currentRound ?? 1} / {state.totalRounds ?? 12}
              </p>
              <h1 className="mt-8 text-5xl font-black md:text-7xl">
                ВЫБИРАЕМ ЛУЧШЕЕ.
              </h1>
              <p className="mt-5 text-sm text-white/50">
                Голосуйте за самое смешное объявление на своих телефонах.
              </p>
              {state.imageUrl && (
                <img
                  src={state.imageUrl}
                  alt="Фотография для объявления"
                  className="mx-auto mt-8 max-h-[360px] w-full border border-white/10 bg-[#111111] object-contain"
                />
              )}
              <div className="mt-8 border border-white/10 bg-[#111111] p-8">
                <p className="text-4xl font-black tabular-nums">
                  {state.votesReceived ?? 0}
                  <span className="text-white/30">/{state.votesRequired ?? 0}</span>
                </p>
                <p className="mt-3 text-[10px] tracking-[0.2em] text-white/40">
                  ГОЛОСОВ ПОЛУЧЕНО
                </p>
              </div>
              <p className="mt-6 text-[10px] tracking-[0.2em] text-white/30">
                АВТОРЫ ОБЪЯВЛЕНИЙ ПОКА СКРЫТЫ
              </p>
            </section>
          )}

          {state?.phase === "reveal" && (
            <section className="w-full max-w-6xl text-center">
              <p className="text-xs tracking-[0.3em] text-[#B7474C]">
                AVITO / REVEAL
              </p>
              <p className="mt-5 text-[10px] tracking-[0.2em] text-white/40">
                ОБЪЯВЛЕНИЕ {state.currentRound ?? 1} / {state.totalRounds ?? 12}
              </p>
              <h1 className="mt-8 text-5xl font-black md:text-7xl">
                РАСКРЫТИЕ.
              </h1>
              {state.imageUrl && (
                <img
                  src={state.imageUrl}
                  alt="Фотография для объявления"
                  className="mx-auto mt-8 max-h-[360px] w-full border border-white/10 bg-[#111111] object-contain"
                />
              )}
              <div className="mt-10 grid gap-4 text-left md:grid-cols-2">
                {(state.answers ?? []).map((answer, index) => (
                  <article
                    key={answer.id}
                    className="border border-[#A43B40]/40 bg-[#111111] p-6"
                  >
                    <p className="text-[10px] tracking-[0.2em] text-[#B7474C]">
                      ОБЪЯВЛЕНИЕ {index + 1}
                    </p>
                    <h2 className="mt-4 text-2xl font-black">
                      {answer.title ?? answer.text}
                    </h2>
                    {answer.description && (
                      <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-white/70">
                        {answer.description}
                      </p>
                    )}
                    {answer.author && (
                      <p className="mt-5 border-t border-white/10 pt-4 text-xs text-white/40">
                        АВТОР: {answer.author}
                      </p>
                    )}
                    <p className="mt-4 text-sm font-bold text-[#D77878]">
                      {answer.votes ?? answer.votesCount ?? answer.voters?.length ?? 0} ГОЛОСОВ
                    </p>
                    {!!answer.voters?.length && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {answer.voters.map((voter, voterIndex) => (
                          <span
                            key={`${answer.id}-${voterIndex}`}
                            className="border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/60"
                          >
                            {voter}
                          </span>
                        ))}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </section>
          )}

          {state?.phase === "finished" && <AvitoResults code={code} />}
        </div>

        <footer className="border-t border-white/10 pt-5 text-[9px] tracking-[0.2em] text-white/25">
          CASE FILE © 2026 — CONFIDENTIAL
        </footer>
      </main>
    );
  }

  // ЛОББИ
  return (
    <main className="min-h-screen bg-black px-6 py-8 text-white md:px-12 md:py-10">
      <header className="flex items-center justify-between border-b border-white/10 pb-6">
        <div>
          <div className="text-xl font-black tracking-[0.2em]">
            CASE FILE<span className="text-[#B7474C]">.</span>
          </div>
          <p className="mt-2 text-[9px] tracking-[0.25em] text-white/35">
            PRIVATE PARTY GAME / 2026
          </p>
        </div>

        <div className="text-right">
          <div className="flex items-center justify-end gap-2 text-[10px] tracking-widest text-green-400">
            <span className="h-2 w-2 rounded-full bg-green-400" />
            LIVE ROOM
          </div>
          <p className="mt-2 text-[9px] text-white/35">
            ОБНОВЛЕНО: {lastUpdated}
          </p>
        </div>
      </header>

      {room.status === "waiting" && (
        <section className="mx-auto mt-12 max-w-6xl">
          <div className="grid gap-8 lg:grid-cols-[1fr_0.8fr]">
            <div className="flex flex-col justify-center">
              <p className="text-[10px] tracking-[0.3em] text-[#B7474C]">
                WAITING ROOM / CASE OPEN
              </p>
              <h1 className="mt-5 text-5xl font-black leading-none tracking-[-0.05em] md:text-7xl">
                ВСЕ НА МЕСТЕ?
              </h1>
              <p className="mt-5 max-w-lg text-sm leading-7 text-white/50">
                Подключайтесь к комнате со своих телефонов. Когда все будут
                готовы, ведущая начнёт игру.
              </p>
              <div className="mt-9 flex items-center gap-3">
                <span className="h-px w-10 bg-[#A43B40]" />
                <span className="text-[10px] tracking-[0.2em] text-white/40">
                  ОЖИДАЕМ УЧАСТНИКОВ
                </span>
              </div>
            </div>

            <div className="border border-white/10 bg-[#111111] p-7 text-center md:p-10">
              <p className="text-[10px] tracking-[0.25em] text-white/40">
                ROOM ACCESS CODE
              </p>
              <div className="my-7 text-6xl font-black tracking-[0.25em] md:text-8xl">
                {room.room_code}
              </div>
              <p className="text-xs text-white/40">
                Введите этот код на своём телефоне
              </p>
              <div className="mt-8 border-t border-white/10 pt-6">
                <div className="flex items-center justify-between text-xs text-white/50">
                  <span>УЧАСТНИКИ</span>
                  <span className="text-white">
                    {players.length} / {room.max_players}
                  </span>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden bg-white/10">
                  <div
                    className="h-full bg-[#A43B40] transition-all"
                    style={{
                      width: `${Math.min(
                        (players.length / room.max_players) * 100,
                        100
                      )}%`,
                    }}
                  />
                </div>
                <p className="mt-4 text-left text-[10px] tracking-widest text-white/40">
                  НА СВЯЗИ:{" "}
                  <span className="text-green-400">{onlineCount}</span> /{" "}
                  {players.length}
                </p>
              </div>
            </div>
          </div>

          <section className="mt-16">
            <div className="flex items-end justify-between border-b border-white/10 pb-5">
              <div>
                <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">
                  ROOM MEMBERS
                </p>
                <h2 className="mt-3 text-2xl font-black">
                  УЧАСТНИКИ ДЕЛА
                </h2>
              </div>
              <p className="text-xs text-white/40">
                {players.length} из {room.max_players}
              </p>
            </div>

            {players.length === 0 ? (
              <div className="py-16 text-center text-sm text-white/40">
                Пока никто не подключился...
              </div>
            ) : (
              <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {players.map((player, index) => (
                  <div
                    key={player.id}
                    className="flex items-center gap-4 border border-white/10 bg-[#111111] p-5"
                  >
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center bg-[#A43B40]/20 text-lg font-black text-[#D77878]">
                      {String(index + 1).padStart(2, "0")}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{player.nickname}</p>
                      <p className="mt-1 text-[9px] tracking-[0.15em] text-white/35">
                        {player.role === "host"
                          ? "HOST / ВЕДУЩАЯ"
                          : "PLAYER / УЧАСТНИК"}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-3">
                        <span className="flex items-center gap-1.5 text-[9px] tracking-widest text-white/45">
                          <span className={`h-1.5 w-1.5 rounded-full ${player.is_ready ? "bg-green-400" : "bg-[#A43B40]"}`} />
                          {player.is_ready ? "ГОТОВ" : "НЕ ГОТОВ"}
                        </span>
                        <span className="flex items-center gap-1.5 text-[9px] tracking-widest text-white/45">
                          <span className={`h-1.5 w-1.5 rounded-full ${connectionColors[player.connection_status]}`} />
                          {connectionLabels[player.connection_status]}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-12 border border-[#A43B40]/30 p-6 text-center">
              <p className="text-sm font-bold tracking-wide">
                ИГРА СКОРО НАЧНЁТСЯ
              </p>
              <p className="mt-2 text-xs text-white/40">
                Не закрывайте страницу и ожидайте начала раунда.
              </p>
            </div>
          </section>
        </section>
      )}

      {room.status === "game_select" && (
        <section className="mx-auto mt-12 max-w-6xl">
          <div className="mb-10">
            <p className="text-[10px] tracking-[0.3em] text-[#B7474C]">
              CASE FILE / GAME SELECTION
            </p>
            <h1 className="mt-5 text-5xl font-black tracking-[-0.05em] md:text-7xl">
              ВЫБЕРИТЕ ОРУЖИЕ.
            </h1>
            <p className="mt-5 max-w-xl text-sm leading-7 text-white/50">
              Четыре способа проверить вашу дружбу. Ожидайте выбора ведущей.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {games.map((game) => {
              const isSelected = room.selected_game === game.id;
              return (
                <div
                  key={game.id}
                  className={`relative flex min-h-64 flex-col justify-between border bg-[#111111] p-7 transition-all duration-300 md:p-9 ${
                    isSelected
                      ? "border-[#A43B40] bg-[#A43B40]/10"
                      : "border-white/10"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <span className="text-sm font-bold tracking-widest text-[#B7474C]">
                      FILE / {game.number}
                    </span>
                    {isSelected && (
                      <span className="border border-[#A43B40] px-3 py-1 text-[9px] tracking-widest text-[#D77878]">
                        ВЫБРАНО
                      </span>
                    )}
                  </div>
                  <div className="mt-12">
                    <h2 className="text-2xl font-black tracking-tight md:text-3xl">
                      {game.name}
                    </h2>
                    <p className="mt-4 max-w-md text-sm leading-6 text-white/50">
                      {game.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-10 border border-white/10 bg-[#111111] p-7 text-center">
            <p className="text-sm font-bold tracking-widest">
              {room.selected_game
                ? "ВЕДУЩАЯ ВЫБРАЛА ИГРУ"
                : "ОЖИДАЕМ ВЫБОРА ВЕДУЩЕЙ"}
            </p>
            <p className="mt-3 text-xs text-white/45">
              Ожидайте инструкций перед началом.
            </p>
          </div>
        </section>
      )}

      {room.status === "preparing" && selectedGame && (
        <section className="mx-auto mt-12 max-w-6xl">
          <div className="border-b border-white/10 pb-8">
            <p className="text-[10px] tracking-[0.3em] text-[#B7474C]">
              CASE FILE / PREPARING
            </p>
            <h1 className="mt-5 text-5xl font-black tracking-[-0.05em] md:text-7xl">
              ПРИГОТОВЬТЕСЬ.
            </h1>
            <p className="mt-5 max-w-xl text-sm leading-7 text-white/50">
              Ведущая выбрала игру. Познакомьтесь с правилами и подтвердите
              готовность на своём телефоне.
            </p>
          </div>

          <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_0.8fr]">
            <div className="border border-[#A43B40]/50 bg-[#111111] p-7 md:p-10">
              <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">
                SELECTED CASE / {selectedGame.number}
              </p>
              <h2 className="mt-5 text-3xl font-black md:text-4xl">
                {selectedGame.name}
              </h2>
              <p className="mt-5 text-sm leading-7 text-white/50">
                {selectedGame.description}
              </p>
              <div className="mt-8 border-t border-white/10 pt-6">
                <p className="text-[10px] tracking-[0.2em] text-[#D77878]">
                  ПРАВИЛА ИГРЫ
                </p>
                <p className="mt-4 text-sm leading-7 text-white/70">
                  {selectedGame.rules}
                </p>
              </div>
              <div className="mt-8 flex items-center justify-between border-t border-white/10 pt-5">
                <span className="text-[10px] tracking-widest text-white/40">
                  МИНИМУМ УЧАСТНИКОВ
                </span>
                <span className="text-xl font-bold">
                  {selectedGame.minPlayers}
                </span>
              </div>
            </div>

            <div className="border border-white/10 bg-[#111111] p-7 md:p-9">
              <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">
                PLAYER STATUS
              </p>
              <h2 className="mt-4 text-2xl font-black">
                СОСТАВ КОМАНДЫ
              </h2>
              <div className="mt-7 flex items-end justify-between">
                <div>
                  <p className="text-5xl font-black">
                    {readyPlayers.length}
                    <span className="text-white/30">
                      /{playingPlayers.length}
                    </span>
                  </p>
                  <p className="mt-2 text-[9px] tracking-[0.2em] text-white/40">
                    ГОТОВЫ К ИГРЕ
                  </p>
                </div>
                <span className="text-[10px] text-white/40">
                  {allReady ? "ВСЕ ГОТОВЫ" : "ОЖИДАНИЕ"}
                </span>
              </div>
              <div className="mt-5 h-1.5 overflow-hidden bg-white/10">
                <div
                  className="h-full bg-[#A43B40] transition-all duration-500"
                  style={{
                    width: `${
                      playingPlayers.length
                        ? (readyPlayers.length / playingPlayers.length) * 100
                        : 0
                    }%`,
                  }}
                />
              </div>
              <div className="mt-7 space-y-4">
                {playingPlayers.map((player, index) => (
                  <div
                    key={player.id}
                    className="flex items-center justify-between border-b border-white/10 pb-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-[10px] text-white/30">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="text-sm font-medium">
                        {player.nickname}
                      </span>
                    </div>
                    <span className={`text-[9px] tracking-widest ${player.is_ready ? "text-green-400" : "text-white/35"}`}>
                      {player.is_ready ? "● ГОТОВ" : "○ ОЖИДАЕТ"}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-8 border border-white/10 p-4">
                <p className="text-xs leading-6 text-white/50">
                  {allReady
                    ? "Все участники готовы. Ведущая может начинать игру."
                    : "Ожидаем подтверждения готовности от участников."}
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {room.status !== "waiting" &&
        room.status !== "game_select" &&
        room.status !== "preparing" && (
          <section className="mx-auto mt-20 max-w-4xl border border-white/10 bg-[#111111] p-10 text-center">
            <p className="text-[10px] tracking-[0.3em] text-[#B7474C]">
              CASE FILE / ROOM STATUS
            </p>
            <h1 className="mt-5 text-4xl font-black">
              {room.status === "results"
                ? "РЕЗУЛЬТАТЫ."
                : room.status === "finished"
                  ? "ДЕЛО ЗАКРЫТО."
                  : "КОМНАТА ОБНОВЛЯЕТСЯ."}
            </h1>
          </section>
        )}

      <footer className="mt-20 border-t border-white/10 pt-6 text-[9px] tracking-[0.2em] text-white/25">
        CASE FILE © 2026 — CONFIDENTIAL
      </footer>
    </main>
  );
}
