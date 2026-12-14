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

// Стабильная сортировка: порядок вариантов не меняется при каждом опросе API.
function getStableSortKey(value: string) {
  let hash = 0;

  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  }

  return hash >>> 0;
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

    if (!player.is_playing) {
      return NextResponse.json(
        { error: "Ты не участвуешь в этой игре." },
        { status: 403 }
      );
    }

    const { data: session, error: sessionError } = await supabaseAdmin
      .from("game_sessions")
      .select("id, current_round, total_rounds, phase, status")
      .eq("room_id", player.room_id)
      .eq("game_type", "fibbage")
      .eq("status", "in_progress")
      .maybeSingle();

    if (sessionError) {
      console.error("Fibbage voting session error:", sessionError);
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

    if (session.phase === "finished") {
      return NextResponse.json({
        success: true,
        phase: "finished",
        finished: true,
        answers: [],
        hasVoted: false,
        revealed: false,
      });
    }

    const { data: round, error: roundError } = await supabaseAdmin
      .from("fibbage_rounds")
      .select("id, round_number, status, question_id")
      .eq("game_session_id", session.id)
      .eq("round_number", session.current_round)
      .maybeSingle();

    if (roundError) {
      console.error("Fibbage voting round error:", roundError);
      return NextResponse.json(
        { error: "Не удалось загрузить раунд." },
        { status: 500 }
      );
    }

    if (!round) {
      return NextResponse.json(
        { error: "Раунд не найден." },
        { status: 404 }
      );
    }

    const blockStart = getBlockStart(round.round_number);
    const blockEnd = getBlockEnd(
      round.round_number,
      session.total_rounds
    );

    const { data: question, error: questionError } = await supabaseAdmin
      .from("fibbage_questions")
      .select("prompt, explanation")
      .eq("id", round.question_id)
      .maybeSingle();

    if (questionError || !question) {
      console.error("Fibbage voting question error:", questionError);
      return NextResponse.json(
        { error: "Не удалось загрузить вопрос." },
        { status: 500 }
      );
    }

    // Во время сбора ответов варианты не показываем.
    if (
      session.phase !== "voting" &&
      session.phase !== "reveal"
    ) {
      return NextResponse.json({
        success: true,
        phase: session.phase,
        roundStatus: round.status,
        roundNumber: round.round_number,
        totalRounds: session.total_rounds,
        blockStart,
        blockEnd,
        roundId: round.id,
        question: question.prompt,
        answers: [],
        hasVoted: false,
        revealed: false,
        message: "Ожидаем начала голосования.",
      });
    }

    if (round.status !== "voting" && round.status !== "reveal") {
      return NextResponse.json({
        success: true,
        phase: session.phase,
        roundStatus: round.status,
        roundNumber: round.round_number,
        totalRounds: session.total_rounds,
        blockStart,
        blockEnd,
        roundId: round.id,
        question: question.prompt,
        answers: [],
        hasVoted: false,
        revealed: false,
        message: "Ожидаем подготовки вариантов ответа.",
      });
    }

    const { data: answers, error: answersError } = await supabaseAdmin
      .from("fibbage_answers")
      .select("id, answer, player_id, is_correct")
      .eq("round_id", round.id);

    if (answersError) {
      console.error("Fibbage voting answers error:", answersError);
      return NextResponse.json(
        { error: "Не удалось загрузить варианты ответов." },
        { status: 500 }
      );
    }

    const availableAnswers = answers ?? [];

    // Сортируем варианты детерминированно для каждого игрока и раунда.
    // Правильный ответ включён в список, но его признак не отправляется
    // клиенту до этапа раскрытия.
    const shuffledAnswers = [...availableAnswers].sort((a, b) => {
      const keyA = getStableSortKey(`${round.id}:${player.id}:${a.id}`);
      const keyB = getStableSortKey(`${round.id}:${player.id}:${b.id}`);
      return keyA - keyB;
    });

    const { data: ownVote, error: voteError } = await supabaseAdmin
      .from("fibbage_votes")
      .select("id, answer_id")
      .eq("round_id", round.id)
      .eq("voter_id", player.id)
      .maybeSingle();

    if (voteError) {
      console.error("Fibbage voting lookup error:", voteError);
      return NextResponse.json(
        { error: "Не удалось проверить голос." },
        { status: 500 }
      );
    }

    const revealed =
      session.phase === "reveal" || round.status === "reveal";

    const correctAnswer = revealed
      ? availableAnswers.find((item) => item.is_correct)?.answer ?? null
      : null;

    return NextResponse.json({
      success: true,
      phase: session.phase,
      roundStatus: round.status,
      roundId: round.id,
      roundNumber: round.round_number,
      totalRounds: session.total_rounds,
      blockStart,
      blockEnd,
      question: question.prompt,
      answers: shuffledAnswers.map((item) => ({
        id: item.id,
        text: item.answer,
        isOwn: item.player_id === player.id,
      })),
      hasVoted: Boolean(ownVote),
      selectedAnswerId: ownVote?.answer_id ?? null,
      revealed,
      correctAnswer,
      explanation: revealed ? question.explanation : null,
    });
  } catch (error) {
    console.error("Fibbage voting API error:", error);
    return NextResponse.json(
      { error: "Ошибка сервера." },
      { status: 500 }
    );
  }
}
