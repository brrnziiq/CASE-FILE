import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../../lib/supabaseAdmin";
import { getCurrentPlayer } from "../../../../lib/playerSession";

const QUESTIONS_PER_BLOCK = 4;

function getBlockStart(roundNumber: number) {
  return (
    Math.floor((roundNumber - 1) / QUESTIONS_PER_BLOCK) *
      QUESTIONS_PER_BLOCK +
    1
  );
}

function getBlockEnd(roundNumber: number, totalRounds: number) {
  return Math.min(
    getBlockStart(roundNumber) + QUESTIONS_PER_BLOCK - 1,
    totalRounds
  );
}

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
      .eq("game_type", "fibbage")
      .eq("status", "in_progress")
      .maybeSingle();

    if (sessionError) {
      console.error("Fibbage session lookup error:", sessionError);
      return NextResponse.json(
        { error: "Не удалось загрузить игровую сессию." },
        { status: 500 }
      );
    }

    if (!session) {
      return NextResponse.json({
        assigned: false,
        waiting: true,
        phase: "waiting",
        message: "Ожидаем начала Fibbage.",
      });
    }

    if (
      session.status === "finished" ||
      session.phase === "finished" ||
      session.current_round > session.total_rounds
    ) {
      return NextResponse.json({
        assigned: false,
        waiting: false,
        finished: true,
        phase: "finished",
        currentRound: session.current_round,
        totalRounds: session.total_rounds,
        message: "Все раунды завершены.",
      });
    }

    const { data: round, error: roundError } = await supabaseAdmin
      .from("fibbage_rounds")
      .select("id, round_number, question_id, status")
      .eq("game_session_id", session.id)
      .eq("round_number", session.current_round)
      .maybeSingle();

    if (roundError || !round) {
      console.error("Fibbage round lookup error:", roundError);
      return NextResponse.json(
        { error: "Не удалось загрузить текущий раунд." },
        { status: 500 }
      );
    }

    const { data: question, error: questionError } = await supabaseAdmin
      .from("fibbage_questions")
      .select("prompt")
      .eq("id", round.question_id)
      .maybeSingle();

    if (questionError || !question) {
      console.error("Fibbage question lookup error:", questionError);
      return NextResponse.json(
        { error: "Не удалось загрузить вопрос." },
        { status: 500 }
      );
    }

    const { data: ownAnswer, error: answerError } = await supabaseAdmin
      .from("fibbage_answers")
      .select("id")
      .eq("round_id", round.id)
      .eq("player_id", player.id)
      .maybeSingle();

    if (answerError) {
      console.error("Fibbage own answer lookup error:", answerError);
      return NextResponse.json(
        { error: "Не удалось проверить твой ответ." },
        { status: 500 }
      );
    }

    const blockStart = getBlockStart(round.round_number);
    const blockEnd = getBlockEnd(
      round.round_number,
      session.total_rounds
    );

    return NextResponse.json({
      assigned: true,
      waiting: false,
      phase: session.phase,
      roundId: round.id,
      roundNumber: round.round_number,
      currentRound: session.current_round,
      totalRounds: session.total_rounds,
      blockStart,
      blockEnd,
      question: question.prompt,
      status: round.status,
      hasSubmitted: Boolean(ownAnswer),
    });
  } catch (error) {
    console.error("Fibbage current round error:", error);
    return NextResponse.json(
      { error: "Не удалось загрузить вопрос Fibbage." },
      { status: 500 }
    );
  }
}
