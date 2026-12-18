"use client";

import { useEffect, useState } from "react";

export default function ReturnToLobbyButton() {
  const [isHost, setIsHost] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function checkHost() {
      try {
        const response = await fetch("/api/session", { cache: "no-store" });
        if (!response.ok) return;
        const data = await response.json();
        if (active) {
          setIsHost(
            data?.authenticated === true && data?.player?.role === "host"
          );
        }
      } catch (requestError) {
        console.error("Host session lookup error:", requestError);
      }
    }

    void checkHost();
    return () => {
      active = false;
    };
  }, []);

  async function returnToLobby() {
    if (!isHost || loading) return;

    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/rooms/transition", {
        method: "POST",
        cache: "no-store",
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Не удалось вернуться в лобби.");
      }

      window.location.reload();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Ошибка возврата в лобби."
      );
      setLoading(false);
    }
  }

  if (!isHost) return null;

  return (
    <div className="mt-10 text-center">
      <button
        type="button"
        onClick={returnToLobby}
        disabled={loading}
        className="border border-[#A43B40] bg-[#A43B40] px-8 py-4 text-xs font-black tracking-[0.2em] text-white transition hover:bg-[#8E3035] disabled:opacity-50"
      >
        {loading ? "ВОЗВРАЩАЕМСЯ..." : "ВЕРНУТЬСЯ В ЛОББИ"}
      </button>
      {error && (
        <p className="mt-4 text-sm text-[#D77878]">{error}</p>
      )}
    </div>
  );
}
