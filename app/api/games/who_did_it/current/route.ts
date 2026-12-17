
import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../../lib/supabaseAdmin";
import { getCurrentPlayer } from "../../../../lib/playerSession";

export async function GET() {
  try {
    const player = await getCurrentPlayer();

    if (!player) {
      return NextResponse.json(
        { error: "Необходимо войти в комнату." },
        { status: 401 }
      );
    }

    const { data: session } = await supabaseAdmin
      .from("game_sessions")
      .select("id,current_round,total_rounds,phase,status")
      .eq("room_id", player.room_id)
      .eq("game_type", "who_did_it")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!session) {
      return NextResponse.json({
        assigned: false,
        waiting: true,
      });
    }

    const { data: entry } = await supabaseAdmin
      .from("who_did_it_entries")
      .select("id,question,answer")
      .eq("game_session_id", session.id)
      .eq("batch_number", session.current_round)
      .eq("player_id", player.id)
      .maybeSingle();

    return NextResponse.json({
      assigned: Boolean(entry),
      roundId: entry?.id ?? null,
      question: entry?.question ?? null,
      hasSubmitted: Boolean(entry?.answer),
      phase: session.phase,
      currentRound: session.current_round,
      totalRounds: session.total_rounds,
      finished:
        session.phase === "finished" ||
        session.status === "finished",
    });
  } catch (error) {
    console.error("Who did it current error:", error);

    return NextResponse.json(
      { error: "Не удалось загрузить задание." },
      { status: 500 }
    );
  }
}
