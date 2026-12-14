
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
        { error: "Только ведущая может вернуть комнату к выбору игры." },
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

    if (room.status !== "results") {
      return NextResponse.json(
        { error: "Комната ещё не находится на этапе результатов." },
        { status: 409 }
      );
    }

    const { data: session, error: sessionError } = await supabaseAdmin
      .from("game_sessions")
      .select("id, status, phase, game_type")
      .eq("room_Id", player.room_id)
      .eq("game_type", "quiplash")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (sessionError || !session) {
      return NextResponse.json(
        { error: "Не удалось проверить завершённую игру." },
        { status: 500 }
      );
    }

    if (session.status !== "finished" || session.phase !== "finished") {
      return NextResponse.json(
        { error: "Предыдущая игра ещё не завершена." },
        { status: 409 }
      );
    }

    const { error: playersError } = await supabaseAdmin
      .from("players")
      .update({ is_ready: false })
      .eq("room_id", player.room_id)
      .eq("is_playing", true);

    if (playersError) {
      console.error("Reset players readiness error:", playersError);

      return NextResponse.json(
        { error: "Не удалось сбросить готовность игроков." },
        { status: 500 }
      );
    }

    const { data: updatedRoom, error: updateError } = await supabaseAdmin
      .from("rooms")
      .update({
        status: "game_select",
        selected_game: null,
      })
      .eq("id", player.room_id)
      .eq("status", "results")
      .select("id, status, selected_game")
      .maybeSingle();

    if (updateError || !updatedRoom) {
      console.error("Return to selection error:", updateError);

      return NextResponse.json(
        { error: "Не удалось вернуть комнату к выбору игры." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      room: updatedRoom,
      message: "Комната возвращена к выбору игры.",
    });
  } catch (error) {
    console.error("Return to selection API error:", error);

    return NextResponse.json(
      { error: "Ошибка сервера." },
      { status: 500 }
    );
  }
}
