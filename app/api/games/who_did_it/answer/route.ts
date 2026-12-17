
import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../../lib/supabaseAdmin";
import { getCurrentPlayer } from "../../../../lib/playerSession";

export async function POST(request: Request) {
  try {
    const player = await getCurrentPlayer();

    if (!player) {
      return NextResponse.json(
        { error: "Необходимо войти в комнату." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const answer =
      typeof body.answer === "string"
        ? body.answer.trim()
        : "";

    if (!answer || answer.length > 300) {
      return NextResponse.json(
        { error: "Ответ должен содержать от 1 до 300 символов." },
        { status: 400 }
      );
    }

    const { data: session } = await supabaseAdmin
      .from("game_sessions")
      .select("id,current_round,phase,status")
      .eq("room_id", player.room_id)
      .eq("game_type", "who_did_it")
      .eq("status", "in_progress")
      .maybeSingle();

    if (!session || session.phase !== "collecting_answers") {
      return NextResponse.json(
        { error: "Приём ответов уже завершён." },
        { status: 409 }
      );
    }

    const { data: entry } = await supabaseAdmin
      .from("who_did_it_entries")
      .select("id,answer")
      .eq("id", body.entryId)
      .eq("game_session_id", session.id)
      .eq("batch_number", session.current_round)
      .eq("player_id", player.id)
      .maybeSingle();

    if (!entry) {
      return NextResponse.json(
        { error: "Задание не найдено." },
        { status: 404 }
      );
    }

    if (entry.answer) {
      return NextResponse.json(
        { error: "Ты уже отправила ответ." },
        { status: 409 }
      );
    }

    const { error } = await supabaseAdmin
      .from("who_did_it_entries")
      .update({
        answer,
        created_at: new Date().toISOString(),
      })
      .eq("id", entry.id)
      .is("answer", null);

    if (error) {
      console.error("Who did it answer save:", error);

      return NextResponse.json(
        { error: "Не удалось сохранить ответ." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Ответ принят. Ждём остальных!",
    });
  } catch (error) {
    console.error("Who did it answer error:", error);

    return NextResponse.json(
      { error: "Ошибка сервера." },
      { status: 500 }
    );
  }
}
