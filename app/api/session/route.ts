
import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../lib/supabaseAdmin";
import { getCurrentPlayer } from "../../lib/playerSession";

export async function GET() {
  try {
    const player = await getCurrentPlayer();

    if (!player) {
      return NextResponse.json(
        { authenticated: false },
        {
          status: 401,
          headers: { "Cache-Control": "no-store" },
        }
      );
    }

    const { data: room, error } = await supabaseAdmin
      .from("rooms")
      .select("room_code, status")
      .eq("id", player.room_id)
      .maybeSingle();

    if (error || !room) {
      return NextResponse.json(
        { authenticated: false },
        {
          status: 401,
          headers: { "Cache-Control": "no-store" },
        }
      );
    }

    return NextResponse.json(
      {
        authenticated: true,
        player: {
          id: player.id,
          nickname: player.nickname,
          role: player.role,
          is_ready: player.is_ready,
          is_playing: player.is_playing,
          coins: player.coins,
        },
        room,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("Session restore error:", error);

    return NextResponse.json(
      { error: "Не удалось восстановить сессию." },
      { status: 500 }
    );
  }
}
