
import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../../lib/supabaseAdmin";
import { getCurrentPlayer } from "../../../../lib/playerSession";

const AVITO_BUCKET = "avito-photos";

export async function GET() {
  try {
    const player = await getCurrentPlayer();

    if (!player) {
      return NextResponse.json(
        { error: "Необходимо войти в комнату." },
        { status: 401 }
      );
    }

    const { data: session, error: sessionError } = await supabaseAdmin
      .from("game_sessions")
      .select("id, current_round, total_rounds, status, phase")
      .eq("room_id", player.room_id)
      .eq("game_type", "avito")
      .eq("status", "in_progress")
      .maybeSingle();

    if (sessionError) {
      console.error("Avito session lookup error:", sessionError);
      return NextResponse.json(
        { error: "Не удалось загрузить игру Avito." },
        { status: 500 }
      );
    }

    if (!session) {
      return NextResponse.json({
        waiting: true,
        assigned: false,
        message: "Ожидаем начала Avito.",
      });
    }

    if (
      session.phase === "finished" ||
      session.current_round > session.total_rounds
    ) {
      return NextResponse.json({
        waiting: false,
        finished: true,
        phase: "finished",
        currentRound: session.current_round,
        totalRounds: session.total_rounds,
      });
    }

    const { data: round, error: roundError } = await supabaseAdmin
      .from("avito_rounds")
      .select("id, round_number, image_path, status")
      .eq("game_session_id", session.id)
      .eq("round_number", session.current_round)
      .maybeSingle();

    if (roundError || !round) {
      console.error("Avito round lookup error:", roundError);
      return NextResponse.json(
        { error: "Не удалось загрузить фотографию раунда." },
        { status: 500 }
      );
    }

    const { data: ownAnswer, error: answerError } = await supabaseAdmin
      .from("avito_answers")
      .select("id")
      .eq("round_id", round.id)
      .eq("player_id", player.id)
      .maybeSingle();

    if (answerError) {
      console.error("Avito answer lookup error:", answerError);
      return NextResponse.json(
        { error: "Не удалось проверить твоё объявление." },
        { status: 500 }
      );
    }

    const { data: imageData } = supabaseAdmin.storage
      .from(AVITO_BUCKET)
      .getPublicUrl(round.image_path);

    return NextResponse.json({
      assigned: true,
      waiting: false,
      finished: false,
      phase: session.phase,
      roundId: round.id,
      roundNumber: round.round_number,
      totalRounds: session.total_rounds,
      status: round.status,
      imageUrl: imageData.publicUrl,
      hasSubmitted: Boolean(ownAnswer),
    });
  } catch (error) {
    console.error("Avito current route error:", error);
    return NextResponse.json(
      { error: "Ошибка загрузки Avito." },
      { status: 500 }
    );
  }
}
