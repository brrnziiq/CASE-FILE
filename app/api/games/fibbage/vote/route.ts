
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

    if (!player.is_playing) {
      return NextResponse.json(
        { error: "Ты не участвуешь в этой игре." },
        { status: 403 }
      );
    }

    let body: { roundId?: unknown; answerId?: unknown };

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Некорректный формат запроса." },
        { status: 400 }
      );
    }

    const { roundId, answerId } = body;

    if (
      typeof roundId !== "string" ||
      typeof answerId !== "string" ||
      !roundId.trim() ||
      !answerId.trim()
    ) {
      return NextResponse.json(
        { error: "Некорректные данные голосования." },
        { status: 400 }
      );
    }

    const { data: session, error: sessionError } =
      await supabaseAdmin
        .from("game_sessions")
        .select("id, current_round")
        .eq("room_id", player.room_id)
        .eq("game_type", "fibbage")
        .eq("status", "in_progress")
        .maybeSingle();

    if (sessionError) {
      console.error("Fibbage vote session lookup error:", sessionError);

      return NextResponse.json(
        { error: "Не удалось проверить игровую сессию." },
        { status: 500 }
      );
    }

    if (!session) {
      return NextResponse.json(
        { error: "Активная игра не найдена." },
        { status: 404 }
      );
    }

    const { data: round, error: roundError } =
      await supabaseAdmin
        .from("fibbage_rounds")
        .select("id, round_number, status")
        .eq("id", roundId)
        .eq("game_session_id", session.id)
        .eq("round_number", session.current_round)
        .maybeSingle();

    if (roundError) {
      console.error("Fibbage vote round lookup error:", roundError);

      return NextResponse.json(
        { error: "Не удалось загрузить раунд." },
        { status: 500 }
      );
    }

    if (!round) {
      return NextResponse.json(
        { error: "Этот раунд сейчас недоступен." },
        { status: 409 }
      );
    }

    if (round.status !== "voting") {
      return NextResponse.json(
        { error: "Сейчас голосование не проводится." },
        { status: 409 }
      );
    }

    const { data: answer, error: answerError } =
      await supabaseAdmin
        .from("fibbage_answers")
        .select("id, player_id, is_correct")
        .eq("id", answerId)
        .eq("round_id", round.id)
        .maybeSingle();

    if (answerError) {
      console.error("Fibbage vote answer lookup error:", answerError);

      return NextResponse.json(
        { error: "Не удалось проверить выбранный ответ." },
        { status: 500 }
      );
    }

    if (!answer) {
      return NextResponse.json(
        { error: "Выбранный ответ не найден." },
        { status: 404 }
      );
    }

    if (answer.player_id === player.id) {
      return NextResponse.json(
        { error: "Нельзя голосовать за собственный ответ." },
        { status: 403 }
      );
    }

    // Проверяем, что голосование всё ещё открыто
    // и текущий раунд не успел измениться.
    const { data: latestRound, error: latestRoundError } =
      await supabaseAdmin
        .from("fibbage_rounds")
        .select("status, round_number")
        .eq("id", round.id)
        .eq("game_session_id", session.id)
        .maybeSingle();

    if (latestRoundError) {
      console.error(
        "Fibbage latest round lookup error:",
        latestRoundError
      );

      return NextResponse.json(
        { error: "Не удалось подтвердить голосование." },
        { status: 500 }
      );
    }

    const { data: latestSession, error: latestSessionError } =
      await supabaseAdmin
        .from("game_sessions")
        .select("current_round, status")
        .eq("id", session.id)
        .maybeSingle();

    if (latestSessionError) {
      console.error(
        "Fibbage latest session lookup error:",
        latestSessionError
      );

      return NextResponse.json(
        { error: "Не удалось подтвердить игровую сессию." },
        { status: 500 }
      );
    }

    if (
      !latestRound ||
      latestRound.status !== "voting" ||
      !latestSession ||
      latestSession.status !== "in_progress" ||
      latestSession.current_round !== round.round_number
    ) {
      return NextResponse.json(
        { error: "Время голосования этого раунда истекло." },
        { status: 409 }
      );
    }

    // Уникальное ограничение БД запрещает повторный голос
    // одного игрока в рамках одного раунда.
    const { error: voteError } = await supabaseAdmin
      .from("fibbage_votes")
      .insert({
        round_id: round.id,
        voter_id: player.id,
        answer_id: answer.id,
      });

    if (voteError) {
      if (voteError.code === "23505") {
        return NextResponse.json(
          { error: "Ты уже проголосовала в этом раунде." },
          { status: 409 }
        );
      }

      console.error("Fibbage vote insert error:", voteError);

      return NextResponse.json(
        { error: "Не удалось сохранить голос." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Твой голос принят!",
    });
  } catch (error) {
    console.error("Fibbage vote API error:", error);

    return NextResponse.json(
      { error: "Ошибка сервера." },
      { status: 500 }
    );
  }
}
