import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";

const ANSWER_DURATION = 60_000;
const VOTING_DURATION = 100_000;
const REVEAL_DURATION = 8_000;
const PLAYER_ACTIVE_WINDOW = 45_000;
const QUESTIONS_PER_BLOCK = 4;

type PageProps = {
  params: Promise<{ code: string }>;
};

type Session = {
  id: string;
  status: string;
  current_round: number;
  total_rounds: number;
  phase: string;
  phase_started_at: string | null;
};

type SessionUpdates = {
  phase?: string;
  status?: string;
  current_round?: number;
  phase_started_at?: string;
};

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

async function claimTransition(
  session: Session,
  updates: SessionUpdates
): Promise<boolean> {
  let query = supabaseAdmin
    .from("game_sessions")
    .update(updates)
    .eq("id", session.id)
    .eq("status", session.status)
    .eq("phase", session.phase)
    .eq("current_round", session.current_round);

  if (session.phase_started_at) {
    query = query.eq("phase_started_at", session.phase_started_at);
  } else {
    query = query.is("phase_started_at", null);
  }

  const { data, error } = await query.select("id").maybeSingle();

  if (error) {
    console.error("Fibbage transition error:", error);
    throw new Error("Не удалось переключить этап Fibbage.");
  }

  return Boolean(data);
}

async function setRoundStatus(
  roundId: string,
  status: "collecting_answers" | "voting" | "reveal" | "finished"
) {
  const { error } = await supabaseAdmin
    .from("fibbage_rounds")
    .update({ status })
    .eq("id", roundId);

  if (error) {
    console.error("Fibbage round status update error:", error);
    throw new Error("Не удалось обновить статус раунда Fibbage.");
  }
}

export async function GET(
  _request: Request,
  { params }: PageProps
) {
  try {
    const { code } = await params;

    const { data: room, error: roomError } = await supabaseAdmin
      .from("rooms")
      .select("id, status")
      .eq("room_code", code.toUpperCase())
      .maybeSingle();

    if (roomError || !room) {
      return NextResponse.json(
        { error: "Комната не найдена." },
        { status: 404 }
      );
    }

    const { data: session, error: sessionError } = await supabaseAdmin
      .from("game_sessions")
      .select(
        "id, status, current_round, total_rounds, phase, phase_started_at"
      )
      .eq("room_id", room.id)
      .eq("game_type", "fibbage")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (sessionError) {
      console.error("Fibbage session error:", sessionError);
      return NextResponse.json(
        { error: "Не удалось загрузить игру." },
        { status: 500 }
      );
    }

    if (!session) {
      return NextResponse.json({ active: false, phase: "waiting" });
    }

    if (session.status === "finished" || session.phase === "finished") {
      return NextResponse.json({
        active: false,
        phase: "finished",
        currentRound: session.current_round,
        totalRounds: session.total_rounds,
      });
    }

    const now = Date.now();
    const phaseStartedAt = session.phase_started_at
      ? new Date(session.phase_started_at).getTime()
      : now;
    const elapsed = Math.max(0, now - phaseStartedAt);

    const { data: round, error: roundError } = await supabaseAdmin
      .from("fibbage_rounds")
      .select("id, round_number, question_id, status")
      .eq("game_session_id", session.id)
      .eq("round_number", session.current_round)
      .maybeSingle();

    if (roundError || !round) {
      console.error("Fibbage round error:", roundError);
      return NextResponse.json(
        { error: "Не удалось загрузить текущий раунд." },
        { status: 500 }
      );
    }

    // Состояние игровой сессии является источником истины.
    // Если предыдущий запрос успел переключить фазу, но не обновил
    // статус раунда, восстанавливаем статус при следующем опросе.
    if (
      session.phase === "voting" &&
      round.status !== "voting"
    ) {
      await setRoundStatus(round.id, "voting");
    } else if (
      session.phase === "reveal" &&
      round.status !== "reveal"
    ) {
      await setRoundStatus(round.id, "reveal");
    } else if (
      session.phase === "collecting_answers" &&
      round.status !== "collecting_answers"
    ) {
      await setRoundStatus(round.id, "collecting_answers");
    }

    const { data: question, error: questionError } = await supabaseAdmin
      .from("fibbage_questions")
      .select("prompt, explanation")
      .eq("id", round.question_id)
      .maybeSingle();

    if (questionError || !question) {
      console.error("Fibbage question error:", questionError);
      return NextResponse.json(
        { error: "Не удалось загрузить вопрос." },
        { status: 500 }
      );
    }

    const { data: answerRows, error: answersError } = await supabaseAdmin
      .from("fibbage_answers")
      .select("id, answer, player_id, is_correct")
      .eq("round_id", round.id)
      .order("created_at", { ascending: true });

    if (answersError) {
      console.error("Fibbage answers error:", answersError);
      return NextResponse.json(
        { error: "Не удалось загрузить ответы." },
        { status: 500 }
      );
    }

    const answers = answerRows ?? [];
    const currentRound = session.current_round;
    const blockStart = getBlockStart(currentRound);
    const blockEnd = getBlockEnd(currentRound, session.total_rounds);

    // ЭТАП 1. Все игроки одновременно отвечают на вопросы блока.
    // После каждого вопроса сервер переключает всех на следующий.
    if (session.phase === "collecting_answers") {
      const { data: players, error: playersError } = await supabaseAdmin
        .from("players")
        .select("id")
        .eq("room_id", room.id)
        .eq("is_playing", true);

      if (playersError) {
        console.error("Fibbage players error:", playersError);
        return NextResponse.json(
          { error: "Не удалось проверить участников." },
          { status: 500 }
        );
      }

      const submittedCount = answers.filter(
        (answer) => !answer.is_correct
      ).length;
      const requiredCount = (players ?? []).length;
      const allAnswered =
        requiredCount > 0 && submittedCount >= requiredCount;
      const timerExpired = elapsed >= ANSWER_DURATION;

      if (allAnswered || timerExpired) {
        const isLastQuestionInBlock = currentRound >= blockEnd;
        const nextPhase = isLastQuestionInBlock
          ? "voting"
          : "collecting_answers";
        const nextRound = isLastQuestionInBlock
          ? blockStart
          : currentRound + 1;

        const advanced = await claimTransition(session, {
          phase: nextPhase,
          current_round: nextRound,
          phase_started_at: new Date().toISOString(),
        });

        if (advanced) {
          await setRoundStatus(round.id, "finished");

          if (nextPhase === "voting") {
            const { data: firstVotingRound } = await supabaseAdmin
              .from("fibbage_rounds")
              .select("id")
              .eq("game_session_id", session.id)
              .eq("round_number", blockStart)
              .maybeSingle();

            if (firstVotingRound) {
              await setRoundStatus(firstVotingRound.id, "voting");
            }
          }
        }

        return NextResponse.json({
          active: true,
          phase: advanced ? nextPhase : "collecting_answers",
          currentRound: advanced ? nextRound : currentRound,
          totalRounds: session.total_rounds,
          blockStart,
          blockEnd,
          submittedAnswers: submittedCount,
          requiredAnswers: requiredCount,
        });
      }

      return NextResponse.json({
        active: true,
        phase: "collecting_answers",
        currentRound,
        totalRounds: session.total_rounds,
        blockStart,
        blockEnd,
        question: question.prompt,
        submittedAnswers: submittedCount,
        requiredAnswers: requiredCount,
        answerTimer: {
          duration: ANSWER_DURATION,
          remaining: Math.max(0, ANSWER_DURATION - elapsed),
          expired: false,
        },
      });
    }

    // ЭТАП 2. Голосование за ответы одного вопроса.
    // Вопросы блока голосуются последовательно после общего сбора ответов.
    if (session.phase === "voting") {
      const { data: players, error: playersError } = await supabaseAdmin
        .from("players")
        .select("id, last_seen_at")
        .eq("room_id", room.id)
        .eq("is_playing", true);

      if (playersError) {
        console.error("Fibbage voting players error:", playersError);
        return NextResponse.json(
          { error: "Не удалось проверить участников." },
          { status: 500 }
        );
      }

      const activeSince = Date.now() - PLAYER_ACTIVE_WINDOW;
      const eligibleVoterIds = (players ?? [])
        .filter((player) => {
          if (!player.last_seen_at) return false;
          const lastSeen = new Date(player.last_seen_at).getTime();
          return Number.isFinite(lastSeen) && lastSeen >= activeSince;
        })
        .map((player) => player.id);

      const eligibleVoterSet = new Set(eligibleVoterIds);

      const { data: votes, error: votesError } = await supabaseAdmin
        .from("fibbage_votes")
        .select("voter_id")
        .eq("round_id", round.id);

      if (votesError) {
        console.error("Fibbage votes error:", votesError);
        return NextResponse.json(
          { error: "Не удалось проверить голоса." },
          { status: 500 }
        );
      }

      const activeVotedIds = new Set(
        (votes ?? [])
          .map((vote) => vote.voter_id)
          .filter((id) => eligibleVoterSet.has(id))
      );

      const voteCount = activeVotedIds.size;
      const eligibleVoters = eligibleVoterIds.length;
      const timerExpired = elapsed >= VOTING_DURATION;

      if (voteCount >= eligibleVoters || timerExpired) {
        const started = await claimTransition(session, {
          phase: "reveal",
          phase_started_at: new Date().toISOString(),
        });

        if (started) {
          await setRoundStatus(round.id, "reveal");
        }

        return NextResponse.json({
          active: true,
          phase: started ? "reveal" : "voting",
          currentRound,
          totalRounds: session.total_rounds,
          blockStart,
          blockEnd,
          votesReceived: voteCount,
          votesRequired: eligibleVoters,
        });
      }

      return NextResponse.json({
        active: true,
        phase: "voting",
        currentRound,
        totalRounds: session.total_rounds,
        blockStart,
        blockEnd,
        question: question.prompt,
        // Показываем все варианты на большом экране, но не раскрываем авторов и правду.
        answers: answers.map((answer) => ({
          id: answer.id,
          text: answer.answer,
        })),
        votesReceived: voteCount,
        votesRequired: eligibleVoters,
        votingTimer: {
          duration: VOTING_DURATION,
          remaining: Math.max(0, VOTING_DURATION - elapsed),
          expired: false,
        },
      });
    }

    // ЭТАП 3. Раскрытие правильного ответа, авторов и начисление очков.
    if (session.phase === "reveal") {
      const { error: awardError } = await supabaseAdmin.rpc(
        "award_fibbage_round",
        {
          p_game_session_id: session.id,
          p_round_id: round.id,
        }
      );

      if (awardError) {
        console.error("Fibbage award error:", awardError);
        return NextResponse.json(
          { error: "Не удалось начислить очки за раунд." },
          { status: 500 }
        );
      }

      const playerIds = answers
        .filter((answer) => answer.player_id)
        .map((answer) => answer.player_id as string);

      const { data: authors, error: authorsError } = playerIds.length
        ? await supabaseAdmin
            .from("players")
            .select("id, nickname")
            .in("id", playerIds)
        : { data: [] };

      if (authorsError) {
        console.error("Fibbage authors error:", authorsError);
      }

      const authorMap = new Map(
        (authors ?? []).map((author) => [author.id, author.nickname])
      );

      const { data: votes, error: votesError } = await supabaseAdmin
        .from("fibbage_votes")
        .select("answer_id, voter_id")
        .eq("round_id", round.id);

      if (votesError) {
        console.error("Fibbage reveal votes error:", votesError);
      }

      const voterIds = (votes ?? []).map((vote) => vote.voter_id);
      const { data: voters, error: votersError } = voterIds.length
        ? await supabaseAdmin
            .from("players")
            .select("id, nickname")
            .in("id", voterIds)
        : { data: [] };

      if (votersError) {
        console.error("Fibbage voters error:", votersError);
      }

      const voterMap = new Map(
        (voters ?? []).map((voter) => [voter.id, voter.nickname])
      );

      const revealedAnswers = answers.map((answer) => {
        const answerVotes = (votes ?? []).filter(
          (vote) => vote.answer_id === answer.id
        );

        return {
          id: answer.id,
          text: answer.answer,
          author: answer.is_correct
            ? "ПРАВИЛЬНЫЙ ОТВЕТ"
            : authorMap.get(answer.player_id ?? "") ?? "Игрок",
          isCorrect: answer.is_correct,
          voters: answerVotes.map(
            (vote) => voterMap.get(vote.voter_id) ?? "Игрок"
          ),
          votesCount: answerVotes.length,
        };
      });

      const correctAnswer =
        answers.find((answer) => answer.is_correct)?.answer ?? null;

      if (elapsed >= REVEAL_DURATION) {
        const isLastQuestionInBlock = currentRound >= blockEnd;
        const isLastQuestionInGame =
          currentRound >= session.total_rounds;

        if (isLastQuestionInGame) {
          const finished = await claimTransition(session, {
            phase: "finished",
            status: "finished",
            phase_started_at: new Date().toISOString(),
          });

          if (finished) {
            await setRoundStatus(round.id, "finished");

            const { error: roomUpdateError } = await supabaseAdmin
              .from("rooms")
              .update({ status: "results" })
              .eq("id", room.id)
              .eq("status", "in_progress");

            if (roomUpdateError) {
              console.error(
                "Fibbage room results update error:",
                roomUpdateError
              );
            }
          }

          return NextResponse.json({
            active: !finished,
            phase: finished ? "finished" : "reveal",
            currentRound,
            totalRounds: session.total_rounds,
          });
        }

        const nextRound = currentRound + 1;
        const nextPhase = isLastQuestionInBlock
          ? "collecting_answers"
          : "voting";

        const advanced = await claimTransition(session, {
          current_round: nextRound,
          phase: nextPhase,
          phase_started_at: new Date().toISOString(),
        });

        if (advanced) {
          await setRoundStatus(round.id, "finished");

          if (nextPhase === "voting") {
            const { data: nextVotingRound } = await supabaseAdmin
              .from("fibbage_rounds")
              .select("id")
              .eq("game_session_id", session.id)
              .eq("round_number", nextRound)
              .maybeSingle();

            if (nextVotingRound) {
              await setRoundStatus(nextVotingRound.id, "voting");
            }
          }
        }

        return NextResponse.json({
          active: true,
          phase: advanced ? nextPhase : "reveal",
          currentRound: advanced ? nextRound : currentRound,
          totalRounds: session.total_rounds,
          blockStart: isLastQuestionInBlock ? nextRound : blockStart,
          blockEnd: isLastQuestionInBlock
            ? getBlockEnd(nextRound, session.total_rounds)
            : blockEnd,
        });
      }

      return NextResponse.json({
        active: true,
        phase: "reveal",
        currentRound,
        totalRounds: session.total_rounds,
        blockStart,
        blockEnd,
        question: question.prompt,
        correctAnswer,
        explanation: question.explanation,
        answers: revealedAnswers,
      });
    }

    return NextResponse.json({
      active: true,
      phase: session.phase,
      currentRound: session.current_round,
      totalRounds: session.total_rounds,
    });
  } catch (error) {
    console.error("Fibbage state API error:", error);
    return NextResponse.json(
      { error: "Ошибка игрового состояния Fibbage." },
      { status: 500 }
    );
  }
}
