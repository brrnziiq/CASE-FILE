
import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../lib/supabaseAdmin";
import { getCurrentPlayer } from "../../../lib/playerSession";

const AVAILABLE_GAMES = [
  "quiplash",
  "who_did_it",
  "fibbage",
  "avito",
] as const;

export async function POST(request: Request) {
  try {
    // Проверяем сессию
    const player = await getCurrentPlayer();

    if (!player) {
      return NextResponse.json(
        { error: "Необходимо войти в комнату." },
        { status: 401 }
      );
    }

    // Выбирать игру может только ведущая
    if (player.role !== "host") {
      return NextResponse.json(
        { error: "Только ведущая может выбирать игру." },
        { status: 403 }
      );
    }

    // Получаем выбранную игру
    const body = await request.json();
    const selectedGame = body.selectedGame;

    if (
      typeof selectedGame !== "string" ||
      !AVAILABLE_GAMES.includes(
        selectedGame as (typeof AVAILABLE_GAMES)[number]
      )
    ) {
      return NextResponse.json(
        { error: "Неизвестная игра." },
        { status: 400 }
      );
    }

    // Проверяем состояние комнаты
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

    if (room.status !== "game_select") {
      return NextResponse.json(
        { error: "Сейчас выбор игры недоступен." },
        { status: 409 }
      );
    }

    // Сохраняем выбор
    const { data: updatedRoom, error: updateError } =
      await supabaseAdmin
        .from("rooms")
        .update({ selected_game: selectedGame })
        .eq("id", player.room_id)
        .eq("status", "game_select")
        .select("selected_game, status")
        .maybeSingle();

    if (updateError) {
      console.error("Game selection error:", updateError);

      return NextResponse.json(
        { error: "Не удалось сохранить выбор игры." },
        { status: 500 }
      );
    }

    if (!updatedRoom) {
      return NextResponse.json(
        { error: "Не удалось обновить комнату." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      room: updatedRoom,
      message: "Игра выбрана.",
    });
  } catch (error) {
    console.error("Select game API error:", error);

    return NextResponse.json(
      { error: "Ошибка сервера." },
      { status: 500 }
    );
  }
}
