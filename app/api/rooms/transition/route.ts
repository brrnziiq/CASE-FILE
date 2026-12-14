
import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../lib/supabaseAdmin";
import { getCurrentPlayer } from "../../../lib/playerSession";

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
        { error: "Только ведущая может перейти к выбору игры." },
        { status: 403 }
      );
    }

    const { data: room, error: roomError } = await supabaseAdmin
      .from("rooms")
      .select("id, status")
      .eq("id", player.room_id)
      .maybeSingle();

    if (roomError || !room) {
      return NextResponse.json(
        { error: "Не удалось найти комнату." },
        { status: 404 }
      );
    }

    if (room.status === "waiting") {
      const { data: players, error: playersError } = await supabaseAdmin
        .from("players")
        .select("id, is_ready")
        .eq("room_id", player.room_id)
        .eq("is_playing", true);

      if (playersError) {
        console.error("Players lookup error:", playersError);
        return NextResponse.json(
          { error: "Не удалось проверить готовность игроков." },
          { status: 500 }
        );
      }

      const playingPlayers = players ?? [];

      if (playingPlayers.length < 4) {
        return NextResponse.json(
          { error: "Для перехода к выбору игры нужно минимум 4 игрока." },
          { status: 400 }
        );
      }

      if (playingPlayers.some((item) => !item.is_ready)) {
        return NextResponse.json(
          { error: "Не все участники готовы." },
          { status: 400 }
        );
      }
    } else if (room.status === "results") {
      const { data: session, error: sessionError } = await supabaseAdmin
        .from("game_sessions")
        .select("id, status, phase, game_type")
        .eq("room_id", player.room_id)
        .in("game_type", ["quiplash", "fibbage", "avito"])
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (sessionError || !session) {
        console.error("Finished session lookup error:", sessionError);
        return NextResponse.json(
          { error: "Не удалось найти завершённую игровую сессию." },
          { status: 500 }
        );
      }

      if (session.status !== "finished" || session.phase !== "finished") {
        return NextResponse.json(
          { error: "Последняя игра ещё не завершена." },
          { status: 409 }
        );
      }
    } else {
      return NextResponse.json(
        { error: "Комната уже перешла на другой этап." },
        { status: 409 }
      );
    }

    const { data: updatedRoom, error: updateError } = await supabaseAdmin
      .from("rooms")
      .update({
        status: "game_select",
        selected_game: null,
      })
      .eq("id", player.room_id)
      .eq("status", room.status)
      .select("id, status, selected_game")
      .maybeSingle();

    if (updateError) {
      console.error("Room transition error:", updateError);
      return NextResponse.json(
        { error: "Не удалось изменить этап комнаты." },
        { status: 500 }
      );
    }

    if (!updatedRoom) {
      return NextResponse.json(
        { error: "Комната уже была изменена." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      room: updatedRoom,
      message: "Комната перешла к выбору игры.",
    });
  } catch (error) {
    console.error("Room transition error:", error);
    return NextResponse.json(
      { error: "Ошибка сервера." },
      { status: 500 }
    );
  }
}
