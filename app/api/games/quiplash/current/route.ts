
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

    const { data: session, error: sessionError } =
      await supabaseAdmin
        .from("game_sessions")
        .select("id, current_round, total_rounds, status")
        .eq("room_id", player.room_id)
        .eq("game_type", "quiplash")
        .eq("status", "in_progress")
        .maybeSingle();

    if (sessionError) {
      console.error("Quiplash session lookup error:", sessionError);

      return NextResponse.json(
        { error: "Не удалось загрузить игровую сессию." },
        { status: 500 }
      );
    }

    if (!session) {
      return NextResponse.json({
        assigned: false,
        waiting: true,
        message: "Ожидаем начала игры.",
      });
    }

    if (session.current_round > session.total_rounds) {
      return NextResponse.json({
        assigned: false,
        waiting: false,
        finished: true,
        message: "Все циклы завершены.",
      });
    }

    const { data: rounds, error: roundsError } =
      await supabaseAdmin
        .from("quiplash_rounds")
        .select(
          "id, round_number, pair_number, question, player_a_id, player_b_id, status"
        )
        .eq("game_session_id", session.id)
        .eq("round_number", session.current_round);

    if (roundsError) {
      console.error("Quiplash rounds lookup error:", roundsError);

      return NextResponse.json(
        { error: "Не удалось загрузить вопрос." },
        { status: 500 }
      );
    }

    const ownRound = (rounds ?? []).find(
      (round) =>
        round.player_a_id === player.id ||
        round.player_b_id === player.id
    );

    if (!ownRound) {
      return NextResponse.json({
        assigned: false,
        waiting: true,
        roundNumber: session.current_round,
        totalRounds: session.total_rounds,
        message: "В этом цикле ты не участвуешь в паре.",
      });
    }

    const { data: ownAnswer, error: answerError } =
      await supabaseAdmin
        .from("quiplash_answers")
        .select("id")
        .eq("round_id", ownRound.id)
        .eq("player_id", player.id)
        .maybeSingle();

    if (answerError) {
      console.error("Quiplash own answer lookup error:", answerError);

      return NextResponse.json(
        { error: "Не удалось проверить ответ." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      assigned: true,
      waiting: false,
      roundId: ownRound.id,
      roundNumber: ownRound.round_number,
      pairNumber: ownRound.pair_number,
      totalRounds: session.total_rounds,
      question: ownRound.question,
      status: ownRound.status,
      hasSubmitted: Boolean(ownAnswer),
    });
  } catch (error) {
    console.error("Quiplash current round error:", error);

    return NextResponse.json(
      { error: "Не удалось загрузить вопрос." },
      { status: 500 }
    );
  }
}
