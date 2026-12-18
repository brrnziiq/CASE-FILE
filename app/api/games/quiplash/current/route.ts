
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

    const ownRounds = (rounds ?? []).filter(
      (round) =>
        round.player_a_id === player.id ||
        round.player_b_id === player.id
    );

    if (ownRounds.length === 0) {
      return NextResponse.json({
        assigned: false,
        waiting: true,
        roundNumber: session.current_round,
        totalRounds: session.total_rounds,
        rounds: [],
        message: "В этом цикле ты не участвуешь в паре.",
      });
    }

    const ownRoundIds = ownRounds.map((round) => round.id);
    const { data: ownAnswers, error: answerError } =
      await supabaseAdmin
        .from("quiplash_answers")
        .select("id, round_id")
        .in("round_id", ownRoundIds)
        .eq("player_id", player.id);

    if (answerError) {
      console.error("Quiplash own answers lookup error:", answerError);

      return NextResponse.json(
        { error: "Не удалось проверить ответы." },
        { status: 500 }
      );
    }

    const answeredRoundIds = new Set(
      (ownAnswers ?? []).map((answer) => answer.round_id)
    );

    const assignments = ownRounds.map((ownRound) => ({
      roundId: ownRound.id,
      roundNumber: ownRound.round_number,
      pairNumber: ownRound.pair_number,
      totalRounds: session.total_rounds,
      question: ownRound.question,
      status: ownRound.status,
      hasSubmitted: answeredRoundIds.has(ownRound.id),
    }));

    // Сохраняем прежние поля ответа для совместимости с другими частями интерфейса.
    return NextResponse.json({
      assigned: true,
      waiting: false,
      ...assignments[0],
      rounds: assignments,
      multipleAssignments: assignments.length > 1,
    });

  } catch (error) {
    console.error("Quiplash current round error:", error);

    return NextResponse.json(
      { error: "Не удалось загрузить вопрос." },
      { status: 500 }
    );
  }
}
