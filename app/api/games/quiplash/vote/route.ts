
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
        .select(
          "id, current_round, current_pair_order, phase"
        )
        .eq("room_id", player.room_id)
        .eq("game_type", "quiplash")
        .eq("status", "in_progress")
        .maybeSingle();

    if (sessionError) {
      console.error("Vote session lookup error:", sessionError);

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

    // Голосование возможно только на соответствующем этапе.
    if (session.phase !== "voting") {
      return NextResponse.json(
        { error: "Сейчас голосование не проводится." },
        { status: 409 }
      );
    }

    // Загружаем только текущую пару текущего цикла.
    const { data: round, error: roundError } =
      await supabaseAdmin
        .from("quiplash_rounds")
        .select(
          "id, round_number, display_order, player_a_id, player_b_id, status"
        )
        .eq("id", roundId)
        .eq("game_session_id", session.id)
        .eq("round_number", session.current_round)
        .eq("display_order", session.current_pair_order)
        .maybeSingle();

    if (roundError) {
      console.error("Vote round lookup error:", roundError);

      return NextResponse.json(
        { error: "Не удалось загрузить пару." },
        { status: 500 }
      );
    }

    if (!round) {
      return NextResponse.json(
        { error: "Эта пара сейчас не открыта для голосования." },
        { status: 409 }
      );
    }

    if (round.status !== "voting") {
      return NextResponse.json(
        { error: "Голосование уже завершено." },
        { status: 409 }
      );
    }

    // Участники пары не могут голосовать за свою пару.
    if (
      player.id === round.player_a_id ||
      player.id === round.player_b_id
    ) {
      return NextResponse.json(
        { error: "Участники этой пары не могут голосовать." },
        { status: 403 }
      );
    }

    // Проверяем, что выбранный ответ принадлежит именно этой паре.
    const { data: answer, error: answerError } =
      await supabaseAdmin
        .from("quiplash_answers")
        .select("id")
        .eq("id", answerId)
        .eq("round_id", round.id)
        .maybeSingle();

    if (answerError) {
      console.error("Vote answer lookup error:", answerError);

      return NextResponse.json(
        { error: "Не удалось проверить ответ." },
        { status: 500 }
      );
    }

    if (!answer) {
      return NextResponse.json(
        { error: "Выбранный ответ не найден." },
        { status: 404 }
      );
    }

    // Дополнительно проверяем, что голосование ещё открыто.
    const { data: latestSession, error: latestSessionError } =
      await supabaseAdmin
        .from("game_sessions")
        .select("phase, current_round, current_pair_order")
        .eq("id", session.id)
        .maybeSingle();

    if (latestSessionError) {
      console.error(
        "Latest session lookup error:",
        latestSessionError
      );

      return NextResponse.json(
        { error: "Не удалось подтвердить голосование." },
        { status: 500 }
      );
    }

    if (
      !latestSession ||
      latestSession.phase !== "voting" ||
      latestSession.current_round !== round.round_number ||
      latestSession.current_pair_order !== round.display_order
    ) {
      return NextResponse.json(
        { error: "Время голосования этой пары истекло." },
        { status: 409 }
      );
    }

    // Уникальное ограничение БД запрещает повторный голос.
    const { error: voteError } = await supabaseAdmin
      .from("quiplash_votes")
      .insert({
        round_id: round.id,
        voter_id: player.id,
        answer_id: answer.id,
      });

    if (voteError) {
      if (voteError.code === "23505") {
        return NextResponse.json(
          { error: "Ты уже проголосовала за эту пару." },
          { status: 409 }
        );
      }

      console.error("Quiplash vote error:", voteError);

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
    console.error("Quiplash vote API error:", error);

    return NextResponse.json(
      { error: "Ошибка сервера." },
      { status: 500 }
    );
  }
}
