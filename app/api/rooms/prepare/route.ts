
import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../lib/supabaseAdmin";
import { getCurrentPlayer } from "../../../lib/playerSession";

const MIN_PLAYERS = 4;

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
        { error: "Только ведущая может перейти к подготовке." },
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

    if (room.status !== "game_select") {
      return NextResponse.json(
        { error: "Сейчас переход к подготовке недоступен." },
        { status: 409 }
      );
    }

    if (!room.selected_game) {
      return NextResponse.json(
        { error: "Сначала выберите игру." },
        { status: 400 }
      );
    }

    const { data: players, error: playersError } = await supabaseAdmin
      .from("players")
      .select("id")
      .eq("room_id", player.room_id)
      .eq("is_playing", true);

    if (playersError) {
      console.error("Prepare players lookup error:", playersError);

      return NextResponse.json(
        { error: "Не удалось проверить участников." },
        { status: 500 }
      );
    }

    const playingPlayers = players ?? [];

    if (playingPlayers.length < MIN_PLAYERS) {
      return NextResponse.json(
        {
          error: `Для этой игры нужно минимум ${MIN_PLAYERS} участника.`,
        },
        { status: 400 }
      );
    }

    const { data: updatedRoom, error: updateError } = await supabaseAdmin
      .from("rooms")
      .update({ status: "preparing" })
      .eq("id", player.room_id)
      .eq("status", "game_select")
      .select("status, selected_game")
      .maybeSingle();

    if (updateError) {
      console.error("Prepare room update error:", updateError);

      return NextResponse.json(
        { error: "Не удалось перейти к подготовке." },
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
      message: "Комната перешла к подготовке.",
    });
  } catch (error) {
    console.error("Prepare API error:", error);

    return NextResponse.json(
      { error: "Ошибка сервера." },
      { status: 500 }
    );
  }
}
