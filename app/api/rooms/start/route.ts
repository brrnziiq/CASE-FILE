import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../lib/supabaseAdmin";
import { getCurrentPlayer } from "../../../lib/playerSession";

const MIN_PLAYERS_BY_GAME: Record<string, number> = {
  quiplash: 4,
  who_did_it: 4,
  fibbage: 4,
  avito: 4,
};

export async function POST() {
  try {
    const player = await getCurrentPlayer();

    if (!player) {
      return NextResponse.json(
        { error: "Необходимо войти в комнату." },
        { status: 401 }
      );
    }

    if (player.role !== "host") {
      return NextResponse.json(
        { error: "Только ведущая может запускать игру." },
        { status: 403 }
      );
    }

    const { data: room, error: roomError } = await supabaseAdmin
      .from("rooms")
      .select("id, status, selected_game")
      .eq("id", player.room_id)
      .maybeSingle();

    if (roomError || !room) {
      return NextResponse.json(
        { error: "Не удалось найти комнату." },
        { status: 404 }
      );
    }

    if (room.status !== "preparing") {
      return NextResponse.json(
        { error: "Сейчас запуск игры недоступен." },
        { status: 409 }
      );
    }

    const minimumPlayers = room.selected_game
      ? MIN_PLAYERS_BY_GAME[room.selected_game]
      : undefined;

    if (!minimumPlayers) {
      return NextResponse.json(
        { error: "Сначала выберите корректную игру." },
        { status: 400 }
      );
    }

    const { data: players, error: playersError } = await supabaseAdmin
      .from("players")
      .select("id, is_ready")
      .eq("room_id", player.room_id)
      .eq("is_playing", true);

    if (playersError) {
      console.error("Start game players lookup error:", playersError);
      return NextResponse.json(
        { error: "Не удалось проверить состав команды." },
        { status: 500 }
      );
    }

    const playingPlayers = players ?? [];

    if (playingPlayers.length < minimumPlayers) {
      return NextResponse.json(
        { error: `Для этой игры нужно минимум ${minimumPlayers} участника.` },
        { status: 400 }
      );
    }

    if (playingPlayers.some((participant) => !participant.is_ready)) {
      return NextResponse.json(
        { error: "Не все участники подтвердили готовность в лобби." },
        { status: 409 }
      );
    }

    const { data: updatedRoom, error: updateError } = await supabaseAdmin
      .from("rooms")
      .update({ status: "in_progress" })
      .eq("id", player.room_id)
      .eq("status", "preparing")
      .select("status, selected_game")
      .maybeSingle();

    if (updateError) {
      console.error("Start game update error:", updateError);
      return NextResponse.json(
        { error: "Не удалось запустить игру." },
        { status: 500 }
      );
    }

    if (!updatedRoom) {
      return NextResponse.json(
        { error: "Комната уже изменила состояние." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      room: updatedRoom,
      message: "Игра запущена.",
    });
  } catch (error) {
    console.error("Start game API error:", error);
    return NextResponse.json(
      { error: "Ошибка сервера." },
      { status: 500 }
    );
  }
}
