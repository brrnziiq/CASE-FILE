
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
      .eq("game_type", "quiplash")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (sessionError || !session) {
      console.error("Quiplash results session lookup:", sessionError);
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

    const { data: results, error: resultsError } =
      await supabaseAdmin.rpc(
        "award_quiplash_winners",
        { p_game_session_id: session.id }
      );

    if (resultsError) {
      console.error("Quiplash results error:", resultsError);
      return NextResponse.json(
        { error: "Не удалось получить результаты игры." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      phase: "finished",
      results: results ?? [],
    });
  } catch (error) {
    console.error("Quiplash results API error:", error);
    return NextResponse.json(
      { error: "Ошибка сервера при загрузке результатов." },
      { status: 500 }
    );
  }
}
