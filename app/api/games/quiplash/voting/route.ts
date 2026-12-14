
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

    if (!player.is_playing) {
      return NextResponse.json(
        { error: "Ты не участвуешь в этой игре." },
        { status: 403 }
      );
    }

    const { data: session, error: sessionError } =
      await supabaseAdmin
        .from("game_sessions")
        .select(
          "id, current_round, total_rounds, phase, current_pair_order"
        )
        .eq("room_id", player.room_id)
        .eq("game_type", "quiplash")
        .eq("status", "in_progress")
        .maybeSingle();

    if (sessionError) {
      console.error("Voting session error:", sessionError);

      return NextResponse.json(
        { error: "Не удалось загрузить игровую сессию." },
        { status: 500 }
      );
    }

    if (!session) {
      return NextResponse.json(
        { error: "Активная игра не найдена." },
        { status: 404 }
      );
    }

    if (session.phase !== "voting") {
      return NextResponse.json({
        success: true,
        phase: session.phase,
        roundNumber: session.current_round,
        totalRounds: session.total_rounds,
        pairs: [],
        message: "Сейчас голосование не проводится.",
      });
    }

    const { data: round, error: roundError } =
      await supabaseAdmin
        .from("quiplash_rounds")
        .select(
          "id, pair_number, player_a_id, player_b_id, status, display_order"
        )
        .eq("game_session_id", session.id)
        .eq("round_number", session.current_round)
        .eq("display_order", session.current_pair_order)
        .maybeSingle();

    if (roundError) {
      console.error("Voting round error:", roundError);

      return NextResponse.json(
        { error: "Не удалось загрузить текущую пару." },
        { status: 500 }
      );
    }

    if (!round || round.status !== "voting") {
      return NextResponse.json({
        success: true,
        phase: session.phase,
        roundNumber: session.current_round,
        totalRounds: session.total_rounds,
        pairs: [],
        message: "Ожидаем начала голосования.",
      });
    }

    // Участники текущей пары не голосуют.
    if (
      round.player_a_id === player.id ||
      round.player_b_id === player.id
    ) {
      return NextResponse.json({
        success: true,
        phase: session.phase,
        roundNumber: session.current_round,
        totalRounds: session.total_rounds,
        pairs: [],
        message: "Ты участвуешь в этой паре и не можешь голосовать.",
      });
    }

    const { data: answers, error: answersError } =
      await supabaseAdmin
        .from("quiplash_answers")
        .select("id, answer, created_at")
        .eq("round_id", round.id)
        .order("created_at", { ascending: true });

    if (answersError) {
      console.error("Voting answers error:", answersError);

      return NextResponse.json(
        { error: "Не удалось загрузить ответы." },
        { status: 500 }
      );
    }

    const availableAnswers = answers ?? [];

    // Без единого ответа голосование невозможно.
    if (availableAnswers.length === 0) {
      return NextResponse.json({
        success: true,
        phase: session.phase,
        roundNumber: session.current_round,
        totalRounds: session.total_rounds,
        pairs: [],
        message: "В этой паре нет ответов для голосования.",
      });
    }

    const { data: ownVote, error: voteError } =
      await supabaseAdmin
        .from("quiplash_votes")
        .select("id, answer_id")
        .eq("round_id", round.id)
        .eq("voter_id", player.id)
        .maybeSingle();

    if (voteError) {
      console.error("Voting lookup error:", voteError);

      return NextResponse.json(
        { error: "Не удалось проверить голос." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      phase: session.phase,
      roundNumber: session.current_round,
      totalRounds: session.total_rounds,
      pairs: [
        {
          roundId: round.id,
          pairNumber: round.pair_number,
          answers: availableAnswers.map((item) => ({
            id: item.id,
            text: item.answer,
          })),
          missingAnswer: availableAnswers.length === 1,
          hasVoted: Boolean(ownVote),
          selectedAnswerId: ownVote?.answer_id ?? null,
          status: round.status,
        },
      ],
      availablePairs: 1,
    });
  } catch (error) {
    console.error("Quiplash voting API error:", error);

    return NextResponse.json(
      { error: "Ошибка сервера." },
      { status: 500 }
    );
  }
}
