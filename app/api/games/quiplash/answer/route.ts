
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
      answer.length > 300
    ) {
      return NextResponse.json(
        { error: "Ответ должен содержать от 1 до 300 символов." },
        { status: 400 }
      );
    }

    const { data: session, error: sessionError } =
      await supabaseAdmin
        .from("game_sessions")
        .select("id, current_round")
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
      return NextResponse.json(
        { error: "Активная игра не найдена." },
        { status: 404 }
      );
    }

    const { data: round, error: roundError } =
      await supabaseAdmin
        .from("quiplash_rounds")
        .select("id, player_a_id, player_b_id, status")
        .eq("id", roundId)
        .eq("game_session_id", session.id)
        .eq("round_number", session.current_round)
        .maybeSingle();

    if (roundError) {
      console.error("Quiplash round lookup error:", roundError);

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

    if (
      player.id !== round.player_a_id &&
      player.id !== round.player_b_id
    ) {
      return NextResponse.json(
        { error: "Вы не участвуете в этой паре." },
        { status: 403 }
      );
    }

    if (round.status !== "answering") {
      return NextResponse.json(
        { error: "Приём ответов для этой пары завершён." },
        { status: 409 }
      );
    }

    // Сначала проверяем, не отправлял ли игрок ответ ранее.
    const { data: existingAnswer, error: existingError } =
      await supabaseAdmin
        .from("quiplash_answers")
        .select("id")
        .eq("round_id", round.id)
        .eq("player_id", player.id)
        .maybeSingle();

    if (existingError) {
      console.error("Quiplash existing answer lookup error:", existingError);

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

    // INSERT вместо UPSERT: существующий ответ не перезаписывается.
    const { error: answerError } = await supabaseAdmin
      .from("quiplash_answers")
      .insert({
        round_id: round.id,
        player_id: player.id,
        answer,
      });

    if (answerError) {
      console.error("Quiplash answer insert error:", answerError);

      return NextResponse.json(
        { error: "Не удалось сохранить ответ." },
        { status: 500 }
      );
    }

    const { count, error: countError } = await supabaseAdmin
      .from("quiplash_answers")
      .select("id", { count: "exact", head: true })
      .eq("round_id", round.id);

    if (countError) {
      console.error("Quiplash answer count error:", countError);

      return NextResponse.json(
        { error: "Ответ сохранён, но не удалось проверить пару." },
        { status: 500 }
      );
    }

    const pairCompleted = (count ?? 0) >= 2;

    if (pairCompleted) {
      const { error: updateError } = await supabaseAdmin
        .from("quiplash_rounds")
        .update({ status: "voting" })
        .eq("id", round.id)
        .eq("status", "answering");

      if (updateError) {
        console.error("Quiplash round update error:", updateError);

        return NextResponse.json(
          { error: "Ответ сохранён, но не удалось завершить этап." },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({
      success: true,
      submitted: true,
      pairCompleted,
      message: pairCompleted
        ? "Оба ответа приняты. Пара готова к голосованию."
        : "Ответ принят. Ожидаем второго участника пары.",
    });
  } catch (error) {
    console.error("Quiplash answer API error:", error);

    return NextResponse.json(
      { error: "Ошибка сервера." },
      { status: 500 }
    );
  }
}
