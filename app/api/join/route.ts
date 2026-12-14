
import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../lib/supabaseAdmin";
import { createPlayerSession } from "../../lib/playerSession";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const nickname =
      typeof body.nickname === "string"
        ? body.nickname.trim()
        : "";

    const roomCode =
      typeof body.roomCode === "string"
        ? body.roomCode.trim().toUpperCase()
        : "";

    if (nickname.length < 1 || nickname.length > 20) {
      return NextResponse.json(
        { error: "Никнейм должен содержать от 1 до 20 символов." },
        { status: 400 }
      );
    }

    if (!/^[A-HJ-NP-Z2-9]{4}$/.test(roomCode)) {
      return NextResponse.json(
        { error: "Проверь код комнаты." },
        { status: 400 }
      );
    }

    const { data: room, error: roomError } = await supabaseAdmin
      .from("rooms")
      .select("id, room_code, status, max_players")
      .eq("room_code", roomCode)
      .maybeSingle();

    if (roomError) {
      console.error("Room lookup error:", roomError);

      return NextResponse.json(
        { error: "Не удалось проверить комнату." },
        { status: 500 }
      );
    }

    if (!room) {
      return NextResponse.json(
        { error: "Комната с таким кодом не найдена." },
        { status: 404 }
      );
    }

    if (room.status !== "waiting") {
      return NextResponse.json(
        { error: "Эта комната уже закрыта для новых игроков." },
        { status: 409 }
      );
    }

    const { count, error: countError } = await supabaseAdmin
      .from("players")
      .select("*", { count: "exact", head: true })
      .eq("room_id", room.id);

    if (countError) {
      console.error("Player count error:", countError);

      return NextResponse.json(
        { error: "Не удалось проверить количество игроков." },
        { status: 500 }
      );
    }

    if ((count ?? 0) >= room.max_players) {
      return NextResponse.json(
        { error: "В комнате уже максимальное количество игроков." },
        { status: 409 }
      );
    }

    const { data: player, error: playerError } = await supabaseAdmin
      .from("players")
      .insert({
        room_id: room.id,
        nickname,
        role: "player",
        is_ready: false,
        is_playing: true,
        coins: 0,
      })
      .select("id, nickname, role, is_ready, is_playing, coins")
      .single();

    if (playerError) {
      if (playerError.code === "23505") {
        return NextResponse.json(
          { error: "Это имя уже занято в комнате. Выбери другое." },
          { status: 409 }
        );
      }

      console.error("Player creation error:", playerError);

      return NextResponse.json(
        { error: "Не удалось добавить игрока." },
        { status: 500 }
      );
    }

    try {
      await createPlayerSession(player.id);
    } catch (sessionError) {
      console.error("Player session error:", sessionError);

      await supabaseAdmin
        .from("players")
        .delete()
        .eq("id", player.id);

      return NextResponse.json(
        { error: "Не удалось создать защищённую сессию игрока." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        room,
        player,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Join API error:", error);

    return NextResponse.json(
      { error: "Ошибка сервера." },
      { status: 500 }
    );
  }
}
