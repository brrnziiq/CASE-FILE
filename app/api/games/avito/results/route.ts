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
      .select("id, status, phase, total_rounds")
      .eq("room_id", room.id)
      .eq("game_type", "avito")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (sessionError || !session) {
      console.error("Avito final session lookup error:", sessionError);
      return NextResponse.json(
        { error: "Игра Avito не найдена." },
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
      console.error("Avito final players lookup error:", playersError);
      return NextResponse.json(
        { error: "Не удалось загрузить игроков." },
        { status: 500 }
      );
    }

    const { data: awards, error: awardsError } = await supabaseAdmin
      .from("avito_awards")
      .select("player_id, points")
      .eq("game_session_id", session.id);

    if (awardsError) {
      console.error("Avito final awards lookup error:", awardsError);
      return NextResponse.json(
        { error: "Не удалось загрузить начисленные очки." },
        { status: 500 }
      );
    }

    const pointsByPlayer = new Map<string, number>();

    for (const award of awards ?? []) {
      pointsByPlayer.set(
        award.player_id,
        (pointsByPlayer.get(award.player_id) ?? 0) + (award.points ?? 0)
      );
    }

    const results = (players ?? [])
      .map((item) => ({
        player_id: item.id,
        nickname: item.nickname,
        awarded_now: pointsByPlayer.get(item.id) ?? 0,
        coins: item.coins ?? 0,
      }))
      .sort((a, b) => b.awarded_now - a.awarded_now || a.nickname.localeCompare(b.nickname, "ru"));

    return NextResponse.json({
      success: true,
      totalRounds: session.total_rounds ?? 12,
      results,
    });
  } catch (error) {
    console.error("Avito final results error:", error);
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера." },
      { status: 500 }
    );
  }
}
