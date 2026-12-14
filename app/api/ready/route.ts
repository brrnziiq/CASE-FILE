
import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../lib/supabaseAdmin";
import { getCurrentPlayer } from "../../lib/playerSession";

export async function POST(request: Request) {
  try {
    const currentPlayer = await getCurrentPlayer();

    if (!currentPlayer) {
      return NextResponse.json(
        { error: "Сессия не найдена. Войди в комнату заново." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const roomCode =
      typeof body.roomCode === "string"
        ? body.roomCode.trim().toUpperCase()
        : "";

    const isReady = body.isReady;

    if (!/^[A-HJ-NP-Z2-9]{4}$/.test(roomCode)) {
      return NextResponse.json(
        { error: "Неверный код комнаты." },
        { status: 400 }
      );
    }

    if (typeof isReady !== "boolean") {
      return NextResponse.json(
        { error: "Некорректный статус готовности." },
        { status: 400 }
      );
    }

    if (!currentPlayer.is_playing) {
      return NextResponse.json(
        { error: "Вы не участвуете в этой игре." },
        { status: 403 }
      );
    }

    const { data: room, error: roomError } = await supabaseAdmin
      .from("rooms")
      .select("id, status")
      .eq("room_code", roomCode)
      .maybeSingle();

    if (roomError || !room) {
      return NextResponse.json(
        { error: "Комната не найдена." },
        { status: 404 }
      );
    }

    if (room.id !== currentPlayer.room_id) {
      return NextResponse.json(
        { error: "Вы не состоите в этой комнате." },
        { status: 403 }
      );
    }

    if (room.status !== "waiting") {
      return NextResponse.json(
        { error: "Нельзя менять готовность после начала игры." },
        { status: 409 }
      );
    }

    const { data: player, error: playerError } = await supabaseAdmin
      .from("players")
      .update({ is_ready: isReady })
      .eq("id", currentPlayer.id)
      .eq("room_id", room.id)
      .select("id, nickname, role, is_ready, is_playing")
      .maybeSingle();

    if (playerError || !player) {
      console.error("Ready update error:", playerError);

      return NextResponse.json(
        { error: "Не удалось обновить готовность игрока." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      player,
    });
  } catch (error) {
    console.error("Ready API error:", error);

    return NextResponse.json(
      { error: "Ошибка сервера." },
      { status: 500 }
    );
  }
}
