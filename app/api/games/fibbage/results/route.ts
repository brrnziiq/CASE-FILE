
import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../../lib/supabaseAdmin";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const code = searchParams.get("code")?.trim().toUpperCase();

    if (!code) {
      return NextResponse.json(
        { error: "Не указан код комнаты." },
        { status: 400 }
      );
    }

    const { data: room, error: roomError } = await supabaseAdmin
      .from("rooms")
      .select("id, room_code")
      .eq("room_code", code)
      .maybeSingle();

    if (roomError || !room) {
      return NextResponse.json(
        { error: "Комната не найдена." },
        { status: 404 }
      );
    }

    const { data: session, error: sessionError } = await supabaseAdmin
      .from("game_sessions")
      .select("id, status, phase, game_type")
      .eq("room_id", room.id)
      .eq("game_type", "fibbage")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (sessionError || !session) {
      console.error("Fibbage results session lookup:", sessionError);
      return NextResponse.json(
        { error: "Игровая сессия не найдена." },
        { status: 404 }
      );
    }

    if (session.status !== "finished" || session.phase !== "finished") {
      return NextResponse.json(
        { error: "Игра ещё не завершена." },
        { status: 409 }
      );
    }

    const { data: players, error: playersError } = await supabaseAdmin
      .from("players")
      .select("id, nickname, coins")
      .eq("room_id", room.id)
      .eq("is_playing", true);

    if (playersError) {
      console.error("Fibbage results players error:", playersError);
      return NextResponse.json(
        { error: "Не удалось загрузить список игроков." },
        { status: 500 }
      );
    }

    const { data: awards, error: awardsError } = await supabaseAdmin
      .from("fibbage_awards")
      .select("player_id, points")
      .eq("game_session_id", session.id);

    if (awardsError) {
      console.error("Fibbage results awards error:", awardsError);
      return NextResponse.json(
        { error: "Не удалось загрузить заработанные очки." },
        { status: 500 }
      );
    }

    const awardedPoints = new Map<string, number>();

    for (const award of awards ?? []) {
      const current = awardedPoints.get(award.player_id) ?? 0;
      awardedPoints.set(
        award.player_id,
        current + Number(award.points ?? 0)
      );
    }

    const results = (players ?? [])
      .map((player) => ({
        player_id: player.id,
        nickname: player.nickname,
        coins: player.coins ?? 0,
        awarded_now: awardedPoints.get(player.id) ?? 0,
      }))
      .sort((a, b) => {
        if (b.awarded_now !== a.awarded_now) {
          return b.awarded_now - a.awarded_now;
        }

        return b.coins - a.coins;
      });

    return NextResponse.json({
      success: true,
      phase: "finished",
      results,
    });
  } catch (error) {
    console.error("Fibbage results API error:", error);

    return NextResponse.json(
      { error: "Ошибка сервера при загрузке результатов." },
      { status: 500 }
    );
  }
}
