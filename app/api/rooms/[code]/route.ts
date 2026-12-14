
import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../lib/supabaseAdmin";

type RouteContext = {
  params: Promise<{
    code: string;
  }>;
};

export async function GET(
  request: Request,
  context: RouteContext
) {
  try {
    const { code } = await context.params;
    const roomCode = code.toUpperCase();

    if (!/^[A-HJ-NP-Z2-9]{4}$/.test(roomCode)) {
      return NextResponse.json(
        { error: "Неверный код комнаты." },
        { status: 400 }
      );
    }

    const { data: room, error: roomError } = await supabaseAdmin
      .from("rooms")
      .select("id, room_code, status, max_players, selected_game")
      .eq("room_code", roomCode)
      .maybeSingle();

    if (roomError) {
      console.error("Room lookup error:", roomError);

      return NextResponse.json(
        { error: "Не удалось загрузить комнату." },
        { status: 500 }
      );
    }

    if (!room) {
      return NextResponse.json(
        { error: "Комната не найдена." },
        { status: 404 }
      );
    }

    const { data: players, error: playersError } = await supabaseAdmin
      .from("players")
      .select("id, nickname, role, is_ready, is_playing, joined_at, last_seen_at")
      .eq("room_id", room.id)
      .order("joined_at", { ascending: true });

    if (playersError) {
      console.error("Players lookup error:", playersError);

      return NextResponse.json(
        { error: "Не удалось загрузить игроков." },
        { status: 500 }
      );
    }

    const now = Date.now();

    const publicRoom = {
      room_code: room.room_code,
      status: room.status,
      max_players: room.max_players,
      selected_game: room.selected_game,
    };

    const publicPlayers = (players ?? []).map((player) => {
      const secondsSinceLastSeen =
        (now - new Date(player.last_seen_at).getTime()) / 1000;

      let connectionStatus: "online" | "no_connection" | "offline";

      if (secondsSinceLastSeen < 60) {
        connectionStatus = "online";
      } else if (secondsSinceLastSeen <= 120) {
        connectionStatus = "no_connection";
      } else {
        connectionStatus = "offline";
      }

      return {
        id: player.id,
        nickname: player.nickname,
        role: player.role,
        is_ready: player.is_ready,
        is_playing: player.is_playing,
        connection_status: connectionStatus,
      };
    });

    return NextResponse.json(
      {
        success: true,
        room: publicRoom,
        players: publicPlayers,
        playerCount: publicPlayers.length,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Lobby API error:", error);

    return NextResponse.json(
      { error: "Ошибка сервера." },
      { status: 500 }
    );
  }
}
