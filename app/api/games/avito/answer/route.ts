import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../../lib/supabaseAdmin";
import { getCurrentPlayer } from "../../../../lib/playerSession";

export async function POST(request: Request) {
  try {
    const player = await getCurrentPlayer();

    if (!player) {
      return NextResponse.json(
        { error: "Игрок не найден" },
        { status: 401 }
      );
    }

    if (!player.is_playing) {
      return NextResponse.json(
        { error: "Вы не участвуете в игре" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { roundId, title, description } = body;

    if (!roundId || typeof roundId !== "string") {
      return NextResponse.json(
        { error: "Не указан раунд" },
        { status: 400 }
      );
    }

    if (
      typeof title !== "string" ||
      title.trim().length < 1 ||
      title.trim().length > 100
    ) {
      return NextResponse.json(
        { error: "Заголовок должен содержать от 1 до 100 символов" },
        { status: 400 }
      );
    }

    if (
      typeof description !== "string" ||
      description.trim().length < 1 ||
      description.trim().length > 500
    ) {
      return NextResponse.json(
        { error: "Описание должно содержать от 1 до 500 символов" },
        { status: 400 }
      );
    }

    // Ищем активную сессию только в комнате текущего игрока.
    // limit(1) защищает от ошибки maybeSingle, если в комнате
    // осталась более чем одна незакрытая сессия этого типа.
    const { data: session, error: sessionError } = await supabaseAdmin
      .from("game_sessions")
      .select("id, current_round, phase, status")
      .eq("room_id", player.room_id)
      .eq("game_type", "avito")
      .eq("status", "in_progress")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (sessionError || !session) {
      console.error("Avito active session lookup error:", sessionError);

      return NextResponse.json(
        { error: "Активная игра Авито в вашей комнате не найдена" },
        { status: 404 }
      );
    }

    if (session.phase !== "collecting_answers") {
      return NextResponse.json(
        { error: "Сейчас нельзя отправлять объявления" },
        { status: 409 }
      );
    }

    const { data: round, error: roundError } = await supabaseAdmin
      .from("avito_rounds")
      .select("id, status, round_number")
      .eq("id", roundId)
      .eq("game_session_id", session.id)
      .eq("round_number", session.current_round)
      .maybeSingle();

    if (roundError || !round) {
      return NextResponse.json(
        { error: "Раунд не найден" },
        { status: 404 }
      );
    }

    if (round.status !== "collecting_answers") {
      return NextResponse.json(
        { error: "Приём объявлений для этого раунда завершён" },
        { status: 409 }
      );
    }

    const { data: existingAnswer } = await supabaseAdmin
      .from("avito_answers")
      .select("id")
      .eq("round_id", round.id)
      .eq("player_id", player.id)
      .maybeSingle();

    if (existingAnswer) {
      return NextResponse.json(
        { error: "Вы уже отправили объявление" },
        { status: 409 }
      );
    }

    const { error: insertError } = await supabaseAdmin
      .from("avito_answers")
      .insert({
        round_id: round.id,
        player_id: player.id,
        title: title.trim(),
        description: description.trim(),
      });

    if (insertError) {
      console.error("Avito answer insert error:", insertError);

      return NextResponse.json(
        { error: "Не удалось сохранить объявление" },
        { status: 500 }
      );
    }

    const { count: answersCount, error: countError } = await supabaseAdmin
      .from("avito_answers")
      .select("id", { count: "exact", head: true })
      .eq("round_id", round.id);

    if (countError) {
      console.error("Avito answers count error:", countError);
    }

    const { count: playersCount, error: playersError } = await supabaseAdmin
      .from("players")
      .select("id", { count: "exact", head: true })
      .eq("room_id", player.room_id)
      .eq("is_playing", true);

    if (playersError) {
      console.error("Avito players count error:", playersError);
    }

    return NextResponse.json({
      success: true,
      allAnswersReceived:
        answersCount !== null &&
        playersCount !== null &&
        answersCount >= playersCount,
      answersCount: answersCount ?? 0,
      playersCount: playersCount ?? 0,
    });
  } catch (error) {
    console.error("Avito answer error:", error);

    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
}
