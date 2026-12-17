
"use client";

import { useEffect, useState } from "react";
import QuiplashPlayer from "./components/QuiplashPlayer";
import FibbagePlayer from "./components/FibbagePlayer";
import AvitoPlayer from "./components/AvitoPlayer";
import WhoDidItPlayer from "./components/WhoDidItPlayer";
import QuiplashResults from "./components/QuiplashResults";
import WhoDidItResults from "./components/WhoDidItResults";

type Screen = "home" | "create" | "join" | "lobby";

type Player = {
  id: string;
  nickname: string;
  role: "host" | "player";
  is_ready: boolean;
  is_playing: boolean;
  coins: number;
};
type GameId = "quiplash" | "who_did_it" | "fibbage" | "avito";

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
    description: "Два игрока отвечают на один вопрос. Остальные выбирают лучший ответ.",
    rules: "Два участника получают одинаковый вопрос и придумывают ответы. Остальные игроки голосуют за самый смешной. Авторы ответов не голосуют в своём раунде.",
    minPlayers: 4,
  },
  {
    id: "who_did_it",
    number: "02",
    name: "КТО ЭТО СДЕЛАЛ?",
    description: "Угадываем, кто из участников оставил анонимную историю.",
    rules: "Участники отправляют истории анонимно. Остальные читают их и пытаются угадать автора.",
    minPlayers: 4,
  },
  {
    id: "fibbage",
    number: "03",
    name: "FIBBAGE",
    description: "Придумываем правдоподобную ложь и пытаемся найти настоящий факт.",
    rules: "Игроки придумывают ложные варианты ответа на вопрос с пропуском. Нужно найти настоящий факт и не попасться на выдумки других.",
    minPlayers: 4,
  },
  {
    id: "avito",
    number: "04",
    name: "ОБЪЯВЛЕНИЕ НА АВИТО",
    description: "Создаём абсурдные объявления на основе фотографий друзей.",
    rules: "Участники создают смешные объявления по фотографиям друзей. Остальные оценивают самые удачные варианты.",
    minPlayers: 4,
  },
];

export default function Home() {
  const [screen, setScreen] = useState<Screen>("home");
  const [nickname, setNickname] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [createdCode, setCreatedCode] = useState("");
  const [playerId, setPlayerId] = useState("");
  const [hostPlays, setHostPlays] = useState(true);
  const [isReady, setIsReady] = useState(false);
  const [players, setPlayers] = useState<Player[]>([]);
  const [message, setMessage] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [isUpdatingReady, setIsUpdatingReady] = useState(false);
  const [isHost, setIsHost] = useState(false);
  const [roomStatus, setRoomStatus] = useState("waiting");
  const [selectedGame, setSelectedGame] = useState<GameId | null>(null);
const [isSelectingGame, setIsSelectingGame] = useState(false);
const [isPreparing, setIsPreparing] = useState(false);
  const [isStartingGame, setIsStartingGame] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  // Автоматическая отправка сигнала активности игрока
useEffect(() => {
  if (screen !== "lobby") return;

  const sendHeartbeat = async () => {
    try {
      await fetch("/api/heartbeat", {
        method: "POST",
        cache: "no-store",
      });
    } catch (error) {
      console.error("Heartbeat error:", error);
    }
  };

  void sendHeartbeat();

  const interval = setInterval(() => {
    void sendHeartbeat();
  }, 10000);

  return () => clearInterval(interval);
}, [screen]);
    // Восстановление комнаты после перезагрузки
  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const response = await fetch("/api/session", {
          cache: "no-store",
        });

        if (!response.ok) return;

        const data = await response.json();

        if (!active || !data.authenticated) return;

        setPlayerId(data.player.id);
        setNickname(data.player.nickname);
        setCreatedCode(data.room.room_code);
        setIsHost(data.player.role === "host");
        setIsReady(data.player.is_ready);
        if (data.room?.status) setRoomStatus(data.room.status);
        setHostPlays(data.player.is_playing);
        setScreen("lobby");
      } catch (error) {
        console.error("Session restore error:", error);
      }
    }

    void restoreSession();

    return () => {
      active = false;
    };
  }, []);

  // Обновление списка участников
  useEffect(() => {
    if (screen !== "lobby" || !createdCode) return;

    let active = true;

    async function loadLobby() {
      try {
        const response = await fetch(
          `/api/rooms/${createdCode}`,
          { cache: "no-store" }
        );

        const data = await response.json();

        if (!response.ok || !active) return;

        setPlayers(data.players ?? []);
        if (data.room?.status) setRoomStatus(data.room.status);
        setSelectedGame(data.room.selected_game ?? null);

        const currentPlayer = (data.players ?? []).find(
          (player: Player) => player.id === playerId
        );

        if (currentPlayer) {
          setIsReady(currentPlayer.is_ready);
        }
      } catch (error) {
        console.error("Lobby refresh error:", error);
      }
    }

    void loadLobby();

    const interval = window.setInterval(loadLobby, 3000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [screen, createdCode, playerId]);

  async function createRoom() {
    if (!nickname.trim()) {
      setMessage("Сначала введи свой никнейм.");
      return;
    }

    setIsCreating(true);
    setMessage("");

    try {
      const response = await fetch("/api/rooms", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          nickname: nickname.trim(),
          hostPlays,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Не удалось создать комнату.");
      }

      setCreatedCode(data.room.room_code);
      setPlayerId(data.host.id);
      setIsReady(data.host.is_ready);
      setIsHost(true);
      setMessage("");
      setScreen("lobby");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Ошибка соединения с сервером."
      );
    } finally {
      setIsCreating(false);
    }
  }

  async function joinRoom() {
    if (!nickname.trim() || roomCode.length !== 4) {
      setMessage("Проверь код комнаты и никнейм.");
      return;
    }

    setIsJoining(true);
    setMessage("");

    try {
      const response = await fetch("/api/join", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          nickname: nickname.trim(),
          roomCode: roomCode.trim().toUpperCase(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Не удалось войти в комнату.");
      }

      setCreatedCode(data.room.room_code);
      setPlayerId(data.player.id);
      setIsReady(data.player.is_ready);
      setIsHost(false);
      setMessage("");
      setScreen("lobby");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Ошибка соединения с сервером."
      );
    } finally {
      setIsJoining(false);
    }
  }
async function transitionToGameSelect() {
  if (!isHost || isTransitioning) return;

  setIsTransitioning(true);
  setMessage("");

  try {
    const response = await fetch("/api/rooms/transition", {
      method: "POST",
      cache: "no-store",
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Не удалось перейти к выбору игры.");
    }

    if (!data.room?.status) {
      throw new Error("Сервер подтвердил переход, но не вернул новый статус комнаты. Обнови страницу и проверь состояние комнаты.");
    }

    setRoomStatus(data.room.status);
    setSelectedGame(data.room.selected_game ?? null);
    setMessage("");
  } catch (error) {
    setMessage(
      error instanceof Error
        ? error.message
        : "Ошибка соединения с сервером."
    );
  } finally {
    setIsTransitioning(false);
  }
}
async function selectGame(gameId: GameId) {
  if (!isHost || isSelectingGame) return;

  setIsSelectingGame(true);
  setMessage("");

  try {
    const response = await fetch("/api/rooms/select-game", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      cache: "no-store",
      body: JSON.stringify({
        selectedGame: gameId,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Не удалось выбрать игру.");
    }

    setSelectedGame(data.room.selected_game);
    setMessage("");
  } catch (error) {
    setMessage(
      error instanceof Error
        ? error.message
        : "Ошибка соединения с сервером."
    );
  } finally {
    setIsSelectingGame(false);
  }
}
async function transitionToPreparing() {
  if (!isHost || !selectedGame || isPreparing) return;

  setIsPreparing(true);
  setMessage("");

  try {
    const response = await fetch("/api/rooms/prepare", {
      method: "POST",
      cache: "no-store",
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Не удалось перейти к подготовке.");
    }

    if (data.room?.status) setRoomStatus(data.room.status);
    setSelectedGame(data.room.selected_game);
    setMessage("");
  } catch (error) {
    setMessage(
      error instanceof Error
        ? error.message
        : "Ошибка соединения с сервером."
    );
  } finally {
    setIsPreparing(false);
  }
}
  async function startGame() {
    if (!isHost || !selectedGame || isStartingGame) return;

    setIsStartingGame(true);
    setMessage("");

    try {
      const response = await fetch("/api/games/start", {
        method: "POST",
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Не удалось запустить игру.");
      }

      if (data.room?.status) setRoomStatus(data.room.status);
      setMessage("");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Ошибка соединения с сервером."
      );
    } finally {
      setIsStartingGame(false);
    }
  }

  async function toggleReady() {
    if (!playerId || !createdCode || isUpdatingReady) return;

    setIsUpdatingReady(true);
    setMessage("");

    try {
      const response = await fetch("/api/ready", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
        
          roomCode: createdCode,
          isReady: !isReady,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Не удалось изменить готовность.");
      }

      setIsReady(data.player.is_ready);

      setPlayers((currentPlayers) =>
        currentPlayers.map((player) =>
          player.id === playerId
            ? { ...player, is_ready: data.player.is_ready }
            : player
        )
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Не удалось связаться с сервером."
      );
    } finally {
      setIsUpdatingReady(false);
    }
  }

  const panel =
    "mx-auto w-full max-w-xl border border-white/10 bg-[#111111] p-6 md:p-9";

  const label =
    "mb-2 block text-[10px] tracking-[0.2em] text-white/50";

  const input =
    "w-full border border-white/20 bg-[#000000] px-4 py-4 text-sm text-white outline-none focus:border-[#B7474C]";

  const primary =
    "w-full bg-[#A43B40] px-6 py-4 text-xs font-bold tracking-[0.15em] text-white transition hover:bg-[#C25257] disabled:cursor-not-allowed disabled:opacity-50";

  const playingPlayers = players.filter((player) => player.is_playing);
  const readyPlayers = playingPlayers.filter((player) => player.is_ready);

  return (
    <main className="min-h-screen bg-[#000000] text-white">

      {/* HEADER */}

      <header className="flex items-center justify-between border-b border-white/10 px-6 py-5 md:px-12">
        <button
          onClick={() => setScreen("home")}
          className="text-xl font-black tracking-[0.2em]"
        >
          CASE FILE<span className="text-[#B7474C]">.</span>
        </button>

        <span className="hidden text-[10px] tracking-[0.2em] text-white/40 sm:block">
          PRIVATE PARTY GAME / 2026
        </span>

        <span className="border border-[#A43B40] px-3 py-2 text-[9px] tracking-[0.2em] text-[#D77878]">
          CLASSIFIED
        </span>
      </header>

      {/* HOME */}

      {screen === "home" && (
        <section className="relative mx-auto flex min-h-[75vh] max-w-6xl items-center overflow-hidden px-6 py-20 md:px-12">

          <div className="pointer-events-none absolute right-0 top-1/2 hidden w-[43%] -translate-y-1/2 lg:block">
            <img
              src="/case-dog.webp"
              alt="Archive photograph"
              className="w-full object-contain opacity-40"
            />
          </div>

          <div className="relative z-10 max-w-2xl">

            <div className="mb-9 flex items-center gap-3">
              <div className="h-px w-10 bg-[#B7474C]" />

              <span className="text-[10px] tracking-[0.3em] text-[#B7474C]">
                АРХИВ ЗАКРЫТЫХ ДЕЛ / №001
              </span>
            </div>

            <h1 className="text-6xl font-black leading-[0.9] tracking-[-0.06em] md:text-8xl">
              НУ ЧТО,
              <br />
              <span className="text-[#B7474C]">
                ПОИГРАЕМ?
              </span>
            </h1>

            <p className="mt-8 max-w-md text-sm leading-7 text-white/55">
              Собирайте друзей, заходите в комнату и играйте.
              Тут пригодятся чувство юмора, хорошая память
              и умение выкручиваться.
            </p>

            <p className="mt-3 text-xs tracking-wide text-white/35">
              Одна комната. Несколько игр. Общий рейтинг.
            </p>

            <div className="mt-10 flex flex-col gap-3 sm:flex-row">

              <button
                className="bg-[#A43B40] px-8 py-5 text-xs font-bold tracking-[0.15em] transition hover:bg-[#C25257]"
                onClick={() => {
                  setNickname("");
                  setMessage("");
                  setScreen("create");
                }}
              >
                СОЗДАТЬ КОМНАТУ →
              </button>

              <button
                className="border border-white/20 px-8 py-5 text-xs tracking-[0.15em] transition hover:bg-white hover:text-black"
                onClick={() => {
                  setNickname("");
                  setRoomCode("");
                  setMessage("");
                  setScreen("join");
                }}
              >
                ВОЙТИ ПО КОДУ
              </button>

            </div>

            {/* STATISTICS */}

            <div className="mt-16 grid max-w-xl grid-cols-3 gap-5 border-t border-white/10 pt-7">

              <div>
                <div className="text-3xl font-bold">04–12</div>
                <div className="mt-2 text-[9px] tracking-[0.15em] text-white/40">
                  ИГРОКОВ
                </div>
              </div>

              <div>
                <div className="text-3xl font-bold">04</div>
                <div className="mt-2 text-[9px] tracking-[0.15em] text-white/40">
                  МИНИ-ИГРЫ
                </div>
              </div>

              <div>
                <div className="text-3xl font-bold">250</div>
                <div className="mt-2 text-[9px] tracking-[0.15em] text-white/40">
                  МОНЕТ ЗА ПОБЕДУ
                </div>
              </div>

            </div>
          </div>
        </section>
      )}

      {/* CREATE ROOM */}

      {screen === "create" && (
        <section className={panel}>

          <p className="mb-5 text-[10px] tracking-[0.25em] text-[#B7474C]">
            HOST ACCESS / NEW CASE
          </p>

          <h1 className="mb-3 text-3xl font-black">
            СОЗДАТЬ ДЕЛО.
          </h1>

          <p className="mb-8 text-sm text-white/50">
            Ведущая, представьтесь. Архив готовится к открытию.
          </p>

          <label className={label}>ВАШ НИКНЕЙМ</label>

          <input
            className={input}
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="Например, Лера"
            maxLength={20}
          />

          <label className="mt-6 flex cursor-pointer items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={hostPlays}
              onChange={(e) => setHostPlays(e.target.checked)}
              className="accent-[#A43B40]"
            />
            Я тоже участвую в играх
          </label>

          <div className="mt-7 border-t border-white/10 pt-5">
            <div className="flex justify-between text-xs text-white/50">
              <span>МАКСИМУМ УЧАСТНИКОВ</span>
              <span className="text-white">12</span>
            </div>

            <div className="mt-3 flex justify-between text-xs text-white/50">
              <span>РАУНДОВ QUIPLASH</span>
              <span className="text-white">15</span>
            </div>
          </div>

          {message && (
            <p className="mt-4 text-xs text-red-400">{message}</p>
          )}

          <button
            onClick={createRoom}
            disabled={isCreating}
            className={primary + " mt-7"}
          >
            {isCreating ? "СОЗДАЁМ КОМНАТУ..." : "СОЗДАТЬ КОМНАТУ →"}
          </button>

          <button
            onClick={() => setScreen("home")}
            className="mt-4 w-full text-xs text-white/40 hover:text-white"
          >
            ← НАЗАД
          </button>

        </section>
      )}

      {/* JOIN ROOM */}

      {screen === "join" && (
        <section className={panel}>

          <p className="mb-5 text-[10px] tracking-[0.25em] text-[#B7474C]">
            PLAYER ACCESS / JOIN CASE
          </p>

          <h1 className="mb-3 text-3xl font-black">
            ВХОД В ДЕЛО.
          </h1>

          <p className="mb-8 text-sm text-white/50">
            Получите код у ведущей и представьтесь остальным участникам.
          </p>

          <label className={label}>КОД КОМНАТЫ</label>

          <input
            className={input + " uppercase tracking-[0.3em]"}
            value={roomCode}
            onChange={(e) =>
              setRoomCode(
                e.target.value
                  .toUpperCase()
                  .replace(/[^A-Z0-9]/g, "")
                  .slice(0, 4)
              )
            }
            placeholder="AB12"
            maxLength={4}
          />

          <label className={label + " mt-6"}>ВАШ НИКНЕЙМ</label>

          <input
            className={input}
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="Как вас называть?"
            maxLength={20}
          />

          {message && (
            <p className="mt-4 text-xs text-[#D77878]">{message}</p>
          )}

          <button
            onClick={joinRoom}
            disabled={isJoining}
            className={primary + " mt-7"}
          >
            {isJoining ? "ПОДКЛЮЧАЕМ..." : "ПОДКЛЮЧИТЬСЯ →"}
          </button>

          <button
            onClick={() => setScreen("home")}
            className="mt-4 w-full text-xs text-white/40 hover:text-white"
          >
            ← НАЗАД
          </button>

        </section>
      )}

      {/* LOBBY / ROOM PHASES */}

      {screen === "lobby" && (
        <section className="mx-auto w-full max-w-xl px-5 py-8 md:px-0 md:py-12">
          {/* WAITING: общий экран ожидания до выбора игры */}
          {roomStatus === "waiting" && (
            <div className={panel}>
              <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">
                {isHost ? "ROOM CREATED / HOST" : "PLAYER CONNECTED"}
              </p>

              <h1 className="mt-5 text-3xl font-black">
                {isHost ? "ДЕЛО ОТКРЫТО." : "ВЫ В ДЕЛЕ."}
              </h1>

              <p className="mt-2 text-sm leading-6 text-white/50">
                {isHost
                  ? "Передайте код комнаты остальным участникам."
                  : "Вы подключились к комнате. Ожидайте остальных игроков."}
              </p>

              <div className="mt-7 bg-white p-5 text-center text-[#171717]">
                <p className="text-[10px] tracking-[0.2em] text-black/50">
                  ROOM ACCESS CODE
                </p>
                <div className="my-3 text-5xl font-black tracking-[0.2em]">
                  {createdCode}
                </div>
                <button
                  className="border border-black/20 px-5 py-3 text-[10px] font-bold tracking-widest"
                  onClick={() => navigator.clipboard.writeText(createdCode)}
                >
                  СКОПИРОВАТЬ КОД
                </button>
              </div>

              <div className="mt-6 border-t border-white/10 pt-5">
                <p className="text-[10px] tracking-[0.2em] text-white/40">
                  ВАШ ПРОФИЛЬ
                </p>
                <div className="mt-3 flex items-center justify-between">
                  <span className="font-bold">{nickname}</span>
                  <span className="text-[9px] text-[#D77878]">
                    {isHost ? "HOST / ВЕДУЩАЯ" : "PLAYER"}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-5 text-white/40">
                  {isHost
                    ? hostPlays
                      ? "Вы ведущая и одновременно участвуете в игре."
                      : "Вы управляете игрой, не занимая игровое место."
                    : "Вы участвуете в играх этой комнаты."}
                </p>
              </div>

              {(!isHost || hostPlays) && (
                <div className="mt-6 border border-white/10 p-4">
                  <p className="text-[10px] tracking-[0.2em] text-white/40">
                    ВАША ГОТОВНОСТЬ
                  </p>
                  <button
                    onClick={toggleReady}
                    disabled={isUpdatingReady}
                    className={
                      "mt-4 w-full px-5 py-4 text-xs font-bold tracking-[0.15em] transition disabled:opacity-50 " +
                      (isReady
                        ? "border border-green-500/50 bg-green-500/10 text-green-400"
                        : "bg-[#A43B40] text-white hover:bg-[#C25257]")
                    }
                  >
                    {isUpdatingReady
                      ? "ОБНОВЛЯЕМ..."
                      : isReady
                        ? "✓ Я ГОТОВ(А)"
                        : "Я ГОТОВ(А) →"}
                  </button>
                </div>
              )}

              <div className="mt-7 border-t border-white/10 pt-5">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] tracking-[0.2em] text-white/40">
                    УЧАСТНИКИ КОМНАТЫ
                  </p>
                  <span className="text-xs text-white/60">
                    {playingPlayers.length}/12 ИГРОКОВ
                  </span>
                </div>
                <p className="mt-2 text-xs text-white/40">
                  ГОТОВЫ {readyPlayers.length} ИЗ {playingPlayers.length}
                </p>

                <div className="mt-5 space-y-3">
                  {players.map((player, index) => (
                    <div
                      key={player.id}
                      className="flex items-center justify-between border-b border-white/10 pb-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="text-xs text-white/30">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {player.nickname}
                            {player.id === playerId && (
                              <span className="ml-2 text-[9px] text-white/30">
                                ВЫ
                              </span>
                            )}
                          </p>
                          <p className="mt-1 text-[9px] tracking-[0.1em] text-white/30">
                            {player.role === "host" ? "ВЕДУЩАЯ" : "ИГРОК"}
                            {!player.is_playing && " · НЕ УЧАСТВУЕТ"}
                          </p>
                        </div>
                      </div>
                      {player.is_playing ? (
                        <span
                          className={
                            "shrink-0 text-[9px] tracking-[0.1em] " +
                            (player.is_ready
                              ? "text-green-400"
                              : "text-white/35")
                          }
                        >
                          {player.is_ready ? "● ГОТОВ" : "○ ОЖИДАЕТ"}
                        </span>
                      ) : (
                        <span className="shrink-0 text-[9px] text-white/30">
                          HOST
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {message && (
                <p className="mt-4 text-xs text-red-400">{message}</p>
              )}

              {isHost && (
                <div className="mt-7 border-t border-white/10 pt-6">
                  <p className="mb-3 text-center text-xs text-white/50">
                    ГОТОВЫ {readyPlayers.length} ИЗ {playingPlayers.length}
                    {" · "}МИНИМУМ 4 ИГРОКА
                  </p>
                  <button
                    onClick={transitionToGameSelect}
                    disabled={
                      isTransitioning ||
                      playingPlayers.length < 4 ||
                      readyPlayers.length !== playingPlayers.length
                    }
                    className={primary}
                  >
                    {isTransitioning
                      ? "ПЕРЕХОДИМ..."
                      : "ПЕРЕЙТИ К ВЫБОРУ ИГРЫ →"}
                  </button>
                </div>
              )}

              {!isHost && (
                <p className="mt-6 border border-white/10 p-4 text-xs leading-5 text-white/45">
                  Ожидайте, пока ведущая проверит готовность участников и
                  перейдёт к выбору игры.
                </p>
              )}
            </div>
          )}

          {/* GAME SELECT: отдельный экран выбора игры */}
          {roomStatus === "game_select" && (
            <div className={panel}>
              <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">
                CASE FILE / GAME SELECTION
              </p>
              <h1 className="mt-5 text-3xl font-black">
                ВЫБЕРИТЕ ИГРУ.
              </h1>
              <p className="mt-2 text-sm leading-6 text-white/50">
                {isHost
                  ? "Выберите игру для следующего раунда. После выбора перейдите к подготовке."
                  : "Ведущая выбирает игру. Оставайтесь на этой странице."}
              </p>

              <div className="mt-7 space-y-3">
                {games.map((game) => {
                  const isSelected = selectedGame === game.id;
                  return (
                    <button
                      key={game.id}
                      type="button"
                      onClick={() => selectGame(game.id)}
                      disabled={!isHost || isSelectingGame}
                      className={
                        "w-full border p-4 text-left transition " +
                        (isSelected
                          ? "border-[#A43B40] bg-[#A43B40]/15"
                          : "border-white/10 bg-[#080808]") +
                        (isHost ? " hover:border-[#A43B40]/70" : " cursor-default")
                      }
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[9px] tracking-[0.2em] text-[#B7474C]">
                            CASE / {game.number}
                          </p>
                          <h2 className="mt-2 text-sm font-bold tracking-wide">
                            {game.name}
                          </h2>
                        </div>
                        <span className="text-[9px] tracking-widest text-white/40">
                          {isSelected
                            ? "✓ ВЫБРАНО"
                            : isHost
                              ? "ВЫБРАТЬ →"
                              : ""}
                        </span>
                      </div>
                      <p className="mt-3 text-xs leading-5 text-white/45">
                        {game.description}
                      </p>
                    </button>
                  );
                })}
              </div>

              {selectedGame && (
                <div className="mt-5 border border-[#A43B40]/40 p-4">
                  <p className="text-[9px] tracking-[0.2em] text-[#D77878]">
                    SELECTED CASE
                  </p>
                  <p className="mt-2 text-sm font-bold">
                    {games.find((game) => game.id === selectedGame)?.name}
                  </p>
                  <p className="mt-2 text-xs leading-5 text-white/45">
                    {isHost
                      ? "Выбор сохранён. Можно переходить к подготовке."
                      : "Ведущая выбрала эту игру. Скоро начнётся подготовка."}
                  </p>
                </div>
              )}

              {isHost && (
                <button
                  onClick={transitionToPreparing}
                  disabled={!selectedGame || isPreparing}
                  className={primary + " mt-5"}
                >
                  {isPreparing
                    ? "ГОТОВИМ КОМНАТУ..."
                    : "ПЕРЕЙТИ К ПОДГОТОВКЕ →"}
                </button>
              )}

              {message && (
                <p className="mt-4 text-xs text-red-400">{message}</p>
              )}
            </div>
          )}

          {/* PREPARING: отдельный экран подготовки без старого лобби */}
          {roomStatus === "preparing" && (
            <div className={panel}>
              <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">
                CASE FILE / PREPARING
              </p>
              <h1 className="mt-5 text-3xl font-black">
                ПОДГОТОВКА К ИГРЕ.
              </h1>
              <p className="mt-2 text-sm leading-6 text-white/50">
                Игра выбрана. Готовность подтверждается один раз в лобби. Ведущая может запускать игру.
              </p>

              {selectedGame ? (
                <div className="mt-7 border border-[#A43B40]/40 bg-[#A43B40]/5 p-5">
                  <p className="text-[9px] tracking-[0.2em] text-[#D77878]">
                    SELECTED CASE /{" "}
                    {games.find((game) => game.id === selectedGame)?.number}
                  </p>
                  <h2 className="mt-3 text-xl font-black">
                    {games.find((game) => game.id === selectedGame)?.name}
                  </h2>
                  <p className="mt-3 text-xs leading-6 text-white/55">
                    {games.find((game) => game.id === selectedGame)?.description}
                  </p>
                  <div className="mt-5 border-t border-white/10 pt-5">
                    <p className="text-[9px] tracking-[0.2em] text-[#D77878]">
                      ПРАВИЛА ИГРЫ
                    </p>
                    <p className="mt-3 text-sm leading-6 text-white/70">
                      {games.find((game) => game.id === selectedGame)?.rules}
                    </p>
                  </div>
                  <p className="mt-5 text-[10px] tracking-[0.15em] text-white/40">
                    МИНИМУМ УЧАСТНИКОВ:{" "}
                    {games.find((game) => game.id === selectedGame)?.minPlayers}
                  </p>
                </div>
              ) : (
                <div className="mt-6 border border-white/10 p-4 text-sm text-white/50">
                  Загружаем выбранную игру...
                </div>
              )}

              <div className="mt-7 border border-white/10 p-4">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[10px] tracking-[0.2em] text-white/45">
                      ГОТОВНОСТЬ КОМАНДЫ
                    </p>
                    <p className="mt-2 text-3xl font-black tabular-nums">
                      {readyPlayers.length}
                      <span className="text-white/30">/{playingPlayers.length}</span>
                    </p>
                  </div>
                  <span className={
                    "text-[10px] tracking-[0.15em] " +
                    (playingPlayers.length > 0 && readyPlayers.length === playingPlayers.length
                      ? "text-green-400"
                      : "text-white/40")
                  }>
                    {playingPlayers.length > 0 && readyPlayers.length === playingPlayers.length
                      ? "ВСЕ ГОТОВЫ"
                      : "ЕСТЬ НЕПОДТВЕРЖДЁННЫЕ"}
                  </span>
                </div>
                <div className="mt-4 space-y-3">
                  {playingPlayers.map((participant) => (
                    <div key={participant.id} className="flex items-center justify-between border-b border-white/10 pb-2">
                      <span className="text-xs text-white/75">
                        {participant.nickname}
                        {participant.id === playerId ? " · ВЫ" : ""}
                      </span>
                      <span className={
                        "text-[9px] tracking-[0.12em] " +
                        (participant.is_ready ? "text-green-400" : "text-white/35")
                      }>
                        {participant.is_ready ? "● ГОТОВ" : "○ НЕ ГОТОВ"}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-[10px] leading-5 text-white/40">
                  Повторно подтверждать готовность не нужно. Если здесь не все готовы, вернитесь в лобби и проверьте статусы участников.
                </p>
              </div>

              {isHost && (
                <div className="mt-6">
                  <p className="mb-3 text-xs leading-5 text-white/50">
                    Команда уже подтвердила готовность в лобби. Можно запускать игру.
                  </p>
                  <button
                    onClick={startGame}
                    disabled={
                      !selectedGame ||
                      isStartingGame ||
                      playingPlayers.length <
                        (games.find((game) => game.id === selectedGame)?.minPlayers ?? 4) ||
                      playingPlayers.length === 0 ||
                      readyPlayers.length !== playingPlayers.length
                    }
                    className={primary}
                  >
                    {isStartingGame ? "ЗАПУСКАЕМ ИГРУ..." : "ЗАПУСТИТЬ ИГРУ →"}
                  </button>
                </div>
              )}

              {!isHost && (
                <div className="mt-6 border border-white/10 p-4">
                  <p className="text-xs leading-5 text-white/55">
                    Готовность команды подтверждена. Ожидайте запуска от ведущей.
                  </p>
                </div>
              )}

              {message && (
                <p className="mt-4 text-xs text-red-400">{message}</p>
              )}
            </div>
          )}

          {/* QUIPLASH: игра открывается прямо на главной странице комнаты */}
          {roomStatus === "in_progress" && selectedGame === "quiplash" && (
            <div className="space-y-6">
              <div className="border-b border-white/10 pb-5">
                <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">
                  CASE FILE / PLAYER SCREEN
                </p>
                <h1 className="mt-3 text-2xl font-black">
                  ИГРА НАЧАЛАСЬ.
                </h1>
                <p className="mt-2 text-sm leading-6 text-white/45">
                  Отвечай и голосуй здесь. Большой экран показывает ход игры всем участникам.
                </p>
              </div>

              <QuiplashPlayer />
            </div>
          )}

          {/* FIBBAGE: игра открывается на телефоне участника */}
          {roomStatus === "in_progress" && selectedGame === "fibbage" && (
            <div className="space-y-6">
              <div className="border-b border-white/10 pb-5">
                <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">
                  CASE FILE / PLAYER SCREEN
                </p>
                <h1 className="mt-3 text-2xl font-black">
                  FIBBAGE НАЧАЛСЯ.
                </h1>
                <p className="mt-2 text-sm leading-6 text-white/45">
                  Придумывай ложные ответы и голосуй за вариант, который считаешь настоящим.
                  Большой экран показывает ход игры всем участникам.
                </p>
              </div>

              <FibbagePlayer />
            </div>
          )}

          {/* AVITO: создание объявлений и голосование на телефоне участника */}
          {roomStatus === "in_progress" && selectedGame === "avito" && (
            <div className="space-y-6">
              <div className="border-b border-white/10 pb-5">
                <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">
                  CASE FILE / PLAYER SCREEN
                </p>
                <h1 className="mt-3 text-2xl font-black">
                  ОБЪЯВЛЕНИЕ НАЧАЛОСЬ.
                </h1>
                <p className="mt-2 text-sm leading-6 text-white/45">
                  Придумай заголовок и описание для фотографии, а затем выбери лучшее объявление.
                  Большой экран показывает ход игры всем участникам.
                </p>
              </div>

              <AvitoPlayer />
            </div>
          )}

          {/* WHO DID IT: игра открывается на телефоне участника */}
          {roomStatus === "in_progress" && selectedGame === "who_did_it" && (
            <div className="space-y-6">
              <div className="border-b border-white/10 pb-5">
                <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">
                  CASE FILE / PLAYER SCREEN
                </p>
                <h1 className="mt-3 text-2xl font-black">
                  КТО ЭТО СДЕЛАЛ?
                </h1>
                <p className="mt-2 text-sm leading-6 text-white/45">
                  Отправляй свой ответ и голосуй за самые смешные сочетания.
                  Большой экран показывает ход игры всем участникам.
                </p>
              </div>

              <WhoDidItPlayer />
            </div>
          )}

          {/* RESULTS: итоги игры и возврат в выбор следующей игры */}
          {roomStatus === "results" &&
            (selectedGame === "quiplash" || selectedGame === "fibbage" || selectedGame === "avito" || selectedGame === "who_did_it") && (
              <div className="space-y-7">
                {selectedGame === "quiplash" ? (
                  <QuiplashResults code={createdCode} />
                ) : selectedGame === "who_did_it" ? (
                  <WhoDidItResults code={createdCode} />
                ) : (
                  <div className="mx-auto w-full max-w-5xl border border-[#A43B40]/40 bg-[#111111] p-8 text-center">
                    <p className="text-[10px] tracking-[0.3em] text-[#B7474C]">
                      CASE FILE / {selectedGame === "avito" ? "AVITO" : "FIBBAGE"} / FINAL REPORT
                    </p>
                    <h1 className="mt-6 text-4xl font-black md:text-6xl">
                      ДЕЛО ЗАКРЫТО.
                    </h1>
                    <p className="mt-4 text-sm text-white/50">
                      {selectedGame === "avito"
                        ? "Все 12 объявлений завершены. Результаты и заработанные очки сохранены."
                        : "Все 12 вопросов завершены. Результаты и заработанные очки сохранены."}
                    </p>
                  </div>
                )}

                {isHost ? (
                  <div className="mx-auto w-full max-w-5xl">
                    <button
                      onClick={transitionToGameSelect}
                      disabled={isTransitioning}
                      className={primary}
                    >
                      {isTransitioning
                        ? "ВОЗВРАЩАЕМСЯ К ВЫБОРУ ИГРЫ..."
                        : "ВЫБРАТЬ СЛЕДУЮЩУЮ ИГРУ →"}
                    </button>
                    {message && (
                      <p className="mt-4 text-center text-xs text-red-400">
                        {message}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="mx-auto w-full max-w-5xl border border-white/10 p-4 text-center text-xs leading-5 text-white/45">
                    Ожидайте, пока ведущая выберет следующую игру.
                  </p>
                )}
              </div>
            )}

          {/* Остальные состояния комнаты */}
          {roomStatus !== "waiting" &&
            roomStatus !== "game_select" &&
            roomStatus !== "preparing" &&
            !(roomStatus === "in_progress" && selectedGame === "quiplash") &&
            !(roomStatus === "in_progress" && selectedGame === "fibbage") &&
            !(roomStatus === "in_progress" && selectedGame === "avito") &&
            !(roomStatus === "in_progress" && selectedGame === "who_did_it") &&
            !(roomStatus === "results" && (selectedGame === "quiplash" || selectedGame === "fibbage" || selectedGame === "avito" || selectedGame === "who_did_it")) && (
              <div className={panel}>
                <p className="text-[10px] tracking-[0.25em] text-[#B7474C]">
                  CASE FILE / ROOM STATUS
                </p>
                <h1 className="mt-5 text-3xl font-black">
                  {roomStatus === "in_progress"
                    ? "ИГРА НАЧАЛАСЬ."
                    : roomStatus === "results"
                      ? "РЕЗУЛЬТАТЫ."
                      : roomStatus === "finished"
                        ? "ДЕЛО ЗАКРЫТО."
                        : "КОМНАТА ОБНОВЛЯЕТСЯ."}
                </h1>
                <p className="mt-3 text-sm leading-6 text-white/50">
                  {roomStatus === "in_progress"
                    ? "Эта мини-игра пока не подключена к экрану игрока."
                    : "Следите за большим экраном и ожидайте дальнейших действий."}
                </p>
              </div>
            )}
        </section>
      )}

      {/* FOOTER */}

      <footer className="border-t border-white/10 px-6 py-6 text-[9px] tracking-[0.2em] text-white/30 md:px-12">
        CASE FILE © 2026 — CONFIDENTIAL
      </footer>

    </main>
  );
}
