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

    const { entryId } = await request.json();

    const { data: session } = await supabaseAdmin
      .from("game_sessions")
      .select("id,current_round,phase,status")
      .eq("room_id", player.room_id)
      .eq("game_type", "who_did_it")
      .eq("status", "in_progress")
      .maybeSingle();

    if (!session || session.phase !== "voting") {
      return NextResponse.json(
        { error: "Голосование закрыто." },
        { status: 409 }
      );
    }

    const { data: entry } = await supabaseAdmin
      .from("who_did_it_entries")
      .select("id,player_id")
      .eq("id", entryId)
      .eq("game_session_id", session.id)
      .eq("batch_number", session.current_round)
      .maybeSingle();

    if (!entry) {
      return NextResponse.json(
        { error: "Ответ не найден." },
        { status: 404 }
      );
    }

    if (entry.player_id === player.id) {
      return NextResponse.json(
        { error: "Нельзя голосовать за собственный ответ." },
        { status: 403 }
      );
    }

    const { error } = await supabaseAdmin
      .from("who_did_it_votes")
      .insert({
        game_session_id: session.id,
        batch_number: session.current_round,
        voter_id: player.id,
        entry_id: entry.id,
      });

    if (error?.code === "23505") {
      return NextResponse.json(
        { error: "Ты уже проголосовала." },
        { status: 409 }
      );
    }

    if (error) {
      console.error("Who did it vote save:", error);

      return NextResponse.json(
        { error: "Не удалось сохранить голос." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Голос принят!",
    });
  } catch (error) {
    console.error("Who did it vote error:", error);

    return NextResponse.json(
      { error: "Ошибка сервера." },
      { status: 500 }
    );
  }
}