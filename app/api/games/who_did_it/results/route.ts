
import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../../lib/supabaseAdmin";

export async function GET(request: Request) {
  try {
    const code = new URL(request.url)
      .searchParams.get("code")
      ?.trim()
      .toUpperCase();

    if (!code) {
      return NextResponse.json(
        { error: "Не указан код комнаты." },
        { status: 400 }
      );
    }

    const { data: room } = await supabaseAdmin
      .from("rooms")
      .select("id")
      .eq("room_code", code)
      .maybeSingle();

    if (!room) {
      return NextResponse.json(
        { error: "Комната не найдена." },
        { status: 404 }
      );
    }

    const { data: session } = await supabaseAdmin
      .from("game_sessions")
      .select("id,status,phase")
      .eq("room_id", room.id)
      .eq("game_type", "who_did_it")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!session || session.status !== "finished") {
      return NextResponse.json(
        { error: "Игра ещё не завершена." },
        { status: 409 }
      );
    }

    const { data: players } = await supabaseAdmin
      .from("players")
      .select("id,nickname,coins")
      .eq("room_id", room.id)
      .eq("is_playing", true);

    const { data: awards } = await supabaseAdmin
      .from("who_did_it_awards")
      .select("player_id,points")
      .eq("game_session_id", session.id);

    const totals = new Map<string, number>();

    for (const a of awards ?? []) {
      totals.set(
        a.player_id,
        (totals.get(a.player_id) ?? 0) + Number(a.points ?? 0)
      );
    }

    const results = (players ?? [])
      .map((p) => ({
        player_id: p.id,
        nickname: p.nickname,
        coins: p.coins ?? 0,
        awarded_now: totals.get(p.id) ?? 0,
      }))
      .sort(
        (a, b) =>
          b.awarded_now - a.awarded_now || b.coins - a.coins
      );

    return NextResponse.json({
      success: true,
      phase: "finished",
      results,
    });
  } catch (error) {
    console.error("Who did it results error:", error);

    return NextResponse.json(
      { error: "Не удалось загрузить результаты." },
      { status: 500 }
    );
  }
}
