import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../../lib/supabaseAdmin";
import { getCurrentPlayer } from "../../../../lib/playerSession";

function stableHash(value: string) {
  let hash = 0;

  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }

  return hash >>> 0;
}

export async function GET() {
  try {
    const player = await getCurrentPlayer();

    if (!player) {
      return NextResponse.json(
        { error: "Игрок не найден" },
        { status: 401 }
      );
    }

    // Ищем активную сессию только в комнате текущего игрока.
    // Это не позволяет старым/параллельным тестовым комнатам
    // мешать загрузке голосования.
    const { data: session, error: sessionError } = await supabaseAdmin
      .from("game_sessions")
      .select("id, current_round, total_rounds, phase, status")
      .eq("room_id", player.room_id)
      .eq("game_type", "avito")
      .eq("status", "in_progress")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (sessionError || !session) {
      console.error("Avito voting session lookup error:", sessionError);

      return NextResponse.json(
        { error: "Активная игра Авито в вашей комнате не найдена" },
        { status: 404 }
      );
    }

    if (session.phase !== "voting" && session.phase !== "reveal") {
      return NextResponse.json(
        { error: "Сейчас не идёт голосование" },
        { status: 409 }
      );
    }

    const { data: round, error: roundError } = await supabaseAdmin
      .from("avito_rounds")
      .select("id, round_number, image_path, status")
      .eq("game_session_id", session.id)
      .eq("round_number", session.current_round)
      .maybeSingle();

    if (roundError || !round) {
      return NextResponse.json(
        { error: "Раунд голосования не найден" },
        { status: 404 }
      );
    }

    const { data: answers, error: answersError } = await supabaseAdmin
      .from("avito_answers")
      .select("id, title, description, player_id")
      .eq("round_id", round.id);

    if (answersError) {
      console.error("Avito voting answers error:", answersError);

      return NextResponse.json(
        { error: "Не удалось загрузить объявления" },
        { status: 500 }
      );
    }

    const { data: existingVote, error: voteError } = await supabaseAdmin
      .from("avito_votes")
      .select("id, answer_id")
      .eq("round_id", round.id)
      .eq("voter_id", player.id)
      .maybeSingle();

    if (voteError) {
      console.error("Avito voting vote check error:", voteError);
    }

    const publicImageUrl = supabaseAdmin.storage
      .from("avito-photos")
      .getPublicUrl(round.image_path).data.publicUrl;

    const shuffledAnswers = [...(answers ?? [])].sort((a, b) => {
      return (
        stableHash(`${round.id}:${a.id}`) -
        stableHash(`${round.id}:${b.id}`)
      );
    });

    return NextResponse.json({
      success: true,
      roundId: round.id,
      roundNumber: round.round_number,
      totalRounds: session.total_rounds,
      phase: session.phase,
      roundStatus: round.status,
      imageUrl: publicImageUrl,
      hasVoted: Boolean(existingVote),
      selectedAnswerId: existingVote?.answer_id ?? null,
      revealed: session.phase === "reveal",
      answers: shuffledAnswers.map((answer) => ({
        id: answer.id,
        title: answer.title,
        description: answer.description,
        isOwn: answer.player_id === player.id,
      })),
    });
  } catch (error) {
    console.error("Avito voting error:", error);

    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
}
