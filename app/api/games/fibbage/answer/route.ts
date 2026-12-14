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

    const body = await request.json();
    const roundId = body.roundId;
    const answer =
      typeof body.answer === "string" ? body.answer.trim() : "";

    if (
      typeof roundId !== "string" ||
      answer.length < 1 ||
      answer.length > 200
    ) {
      return NextResponse.json(
        { error: "Ответ должен содержать от 1 до 200 символов." },
        { status: 400 }
      );
    }

    const { data: session, error: sessionError } = await supabaseAdmin
      .from("game_sessions")
      .select("id, current_round")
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
      return NextResponse.json(
        { error: "Активная игра не найдена." },
        { status: 404 }
      );
    }

    const { data: round, error: roundError } = await supabaseAdmin
      .from("fibbage_rounds")
      .select("id, status")
      .eq("id", roundId)
      .eq("game_session_id", session.id)
      .eq("round_number", session.current_round)
      .maybeSingle();

    if (roundError) {
      console.error("Fibbage round lookup error:", roundError);
      return NextResponse.json(
        { error: "Не удалось загрузить раунд." },
        { status: 500 }
      );
    }

    if (!round) {
      return NextResponse.json(
        { error: "Раунд не найден или уже переключился." },
        { status: 404 }
      );
    }

    if (round.status !== "collecting_answers") {
      return NextResponse.json(
        { error: "Приём ответов для этого раунда завершён." },
        { status: 409 }
      );
    }

    const { data: existingAnswer, error: existingError } =
      await supabaseAdmin
        .from("fibbage_answers")
        .select("id")
        .eq("round_id", round.id)
        .eq("player_id", player.id)
        .maybeSingle();

    if (existingError) {
      console.error("Fibbage existing answer lookup error:", existingError);
      return NextResponse.json(
        { error: "Не удалось проверить предыдущий ответ." },
        { status: 500 }
      );
    }

    if (existingAnswer) {
      return NextResponse.json(
        { error: "Ты уже отправила ответ. Изменить его нельзя." },
        { status: 409 }
      );
    }

    const { error: answerError } = await supabaseAdmin
      .from("fibbage_answers")
      .insert({
        round_id: round.id,
        player_id: player.id,
        answer,
        is_correct: false,
      });

    if (answerError) {
      console.error("Fibbage answer insert error:", answerError);
      return NextResponse.json(
        { error: "Не удалось сохранить ответ." },
        { status: 500 }
      );
    }

    const { count: submittedCount, error: countError } =
      await supabaseAdmin
        .from("fibbage_answers")
        .select("id", { count: "exact", head: true })
        .eq("round_id", round.id)
        .eq("is_correct", false);

    if (countError) {
      console.error("Fibbage answer count error:", countError);
      return NextResponse.json(
        { error: "Ответ сохранён, но не удалось проверить количество ответов." },
        { status: 500 }
      );
    }

    const { count: playersCount, error: playersError } =
      await supabaseAdmin
        .from("players")
        .select("id", { count: "exact", head: true })
        .eq("room_id", player.room_id)
        .eq("is_playing", true);

    if (playersError) {
      console.error("Fibbage players count error:", playersError);
      return NextResponse.json(
        { error: "Ответ сохранён, но не удалось проверить участников." },
        { status: 500 }
      );
    }

    const allAnswersReceived =
      (playersCount ?? 0) > 0 &&
      (submittedCount ?? 0) >= (playersCount ?? 0);

    // Здесь намеренно НЕ переключаем этап и не меняем статус раунда.
    // Общий state-маршрут увидит все ответы и сам переведёт игроков
    // на следующий вопрос или к голосованию после четвёртого вопроса блока.

    return NextResponse.json({
      success: true,
      submitted: true,
      submittedAnswers: submittedCount ?? 0,
      requiredAnswers: playersCount ?? 0,
      allAnswersReceived,
      message: allAnswersReceived
        ? "Все ответы приняты. Переходим дальше."
        : "Ответ принят. Ожидаем остальных игроков.",
    });
  } catch (error) {
    console.error("Fibbage answer API error:", error);
    return NextResponse.json(
      { error: "Ошибка сервера." },
      { status: 500 }
    );
  }
}
