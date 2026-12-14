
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
        { error: "Ты не участвуешь в игре." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const roundId =
      typeof body.roundId === "string" ? body.roundId : "";
    const answerId =
      typeof body.answerId === "string" ? body.answerId : "";

    if (!roundId || !answerId) {
      return NextResponse.json(
        { error: "Не выбрано объявление." },
        { status: 400 }
      );
    }

    const { data: session, error: sessionError } =
      await supabaseAdmin
        .from("game_sessions")
        .select("id, current_round, phase, status")
        .eq("room_id", player.room_id)
        .eq("game_type", "avito")
        .eq("status", "in_progress")
        .maybeSingle();

    if (sessionError || !session) {
      return NextResponse.json(
        { error: "Активная игра не найдена." },
        { status: 404 }
      );
    }

    if (session.phase !== "voting") {
      return NextResponse.json(
        { error: "Сейчас голосование недоступно." },
        { status: 409 }
      );
    }

    const { data: round, error: roundError } =
      await supabaseAdmin
        .from("avito_rounds")
        .select("id, status, round_number")
        .eq("id", roundId)
        .eq("game_session_id", session.id)
        .eq("round_number", session.current_round)
        .maybeSingle();

    if (roundError || !round || round.status !== "voting") {
      return NextResponse.json(
        { error: "Этот раунд сейчас не принимает голоса." },
        { status: 409 }
      );
    }

    const { data: answer, error: answerError } =
      await supabaseAdmin
        .from("avito_answers")
        .select("id, player_id")
        .eq("id", answerId)
        .eq("round_id", round.id)
        .maybeSingle();

    if (answerError || !answer) {
      return NextResponse.json(
        { error: "Объявление не найдено." },
        { status: 404 }
      );
    }

    if (answer.player_id === player.id) {
      return NextResponse.json(
        { error: "Нельзя голосовать за своё объявление." },
        { status: 400 }
      );
    }

    const { error: voteError } = await supabaseAdmin
      .from("avito_votes")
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

      console.error("Avito vote insert error:", voteError);

      return NextResponse.json(
        { error: "Не удалось сохранить голос." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Голос принят!",
    });
  } catch (error) {
    console.error("Avito vote API error:", error);

    return NextResponse.json(
      { error: "Ошибка сервера." },
      { status: 500 }
    );
  }
}
