
import { NextResponse } from "next/server";
import { randomInt } from "node:crypto";
import { supabaseAdmin } from "../../lib/supabaseAdmin";
import { createPlayerSession } from "../../lib/playerSession";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateRoomCode(): string {
  return Array.from(
    { length: 4 },
    () => ALPHABET[randomInt(ALPHABET.length)]
  ).join("");
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const nickname =
      typeof body.nickname === "string"
        ? body.nickname.trim()
        : "";

    const hostPlays = body.hostPlays === true;

    if (nickname.length < 1 || nickname.length > 20) {
      return NextResponse.json(
        { error: "Никнейм должен содержать от 1 до 20 символов." },
        { status: 400 }
      );
    }

    let room = null;
    let roomCode = "";

    for (let attempt = 0; attempt < 5; attempt++) {
      roomCode = generateRoomCode();

      const { data, error } = await supabaseAdmin
        .from("rooms")
        .insert({
          room_code: roomCode,
          status: "waiting",
          max_players: 13,
        })
        .select("id, room_code, status, max_players")
        .single();

      if (!error) {
        room = data;
        break;
      }

      if (error.code !== "23505") {
        console.error("Room creation error:", error);

        return NextResponse.json(
          { error: "Не удалось создать комнату." },
          { status: 500 }
        );
      }
    }

    if (!room) {
      return NextResponse.json(
        { error: "Не удалось подобрать свободный код." },
        { status: 503 }
      );
    }

    const { data: host, error: playerError } = await supabaseAdmin
      .from("players")
      .insert({
        room_id: room.id,
        nickname,
        role: "host",
        is_ready: true,
        is_playing: hostPlays,
        coins: 0,
      })
      .select("id, nickname, role, is_ready, is_playing, coins")
      .single();

    if (playerError) {
      console.error("Host creation error:", playerError);

      await supabaseAdmin
        .from("rooms")
        .delete()
        .eq("id", room.id);

      return NextResponse.json(
        { error: "Не удалось добавить ведущую." },
        { status: 500 }
      );
    }

    try {
      await createPlayerSession(host.id);
    } catch (sessionError) {
      console.error("Host session error:", sessionError);

      await supabaseAdmin
        .from("rooms")
        .delete()
        .eq("id", room.id);

      return NextResponse.json(
        { error: "Не удалось создать защищённую сессию ведущей." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        room,
        host,
        publicScreen: `/screen/${room.room_code}`,
        hostScreen: `/host/${room.room_code}`,
        playerScreen: `/play/${room.room_code}`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Room API error:", error);

    return NextResponse.json(
      { error: "Ошибка сервера." },
      { status: 500 }
    );
  }
}
