
import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";

const ANSWER_DURATION = 120_000;
const VOTING_DURATION = 120_000;
const REVEAL_DURATION = 8_000;
const PLAYER_ACTIVE_WINDOW = 45_000;
const ROUNDS_PER_BLOCK = 4;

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
    Math.floor((roundNumber - 1) / ROUNDS_PER_BLOCK) *
      ROUNDS_PER_BLOCK +
    1
  );
}

function getBlockEnd(roundNumber: number, totalRounds: number) {
  return Math.min(
    getBlockStart(roundNumber) + ROUNDS_PER_BLOCK - 1,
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
    console.error("Avito transition error:", error);
    throw new Error("Не удалось переключить этап Avito.");
  }

  return Boolean(data);
}

async function setRoundStatus(
  roundId: string,
  status: "collecting_answers" | "voting" | "reveal" | "finished"
) {
  const { error } = await supabaseAdmin
    .from("avito_rounds")
    .update({ status })
    .eq("id", roundId);

  if (error) {
    console.error("Avito round status update error:", error);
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
      .eq("game_type", "avito")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (sessionError) {
      console.error("Avito session error:", sessionError);
      return NextResponse.json(
        { error: "Не удалось загрузить игру." },
        { status: 500 }
      );
    }

    if (!session) {
      return NextResponse.json({
        active: false,
        phase: "waiting",
      });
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
      .from("avito_rounds")
      .select("id, round_number, image_path, status")
      .eq("game_session_id", session.id)
      .eq("round_number", session.current_round)
      .maybeSingle();

    if (roundError || !round) {
      console.error("Avito round error:", roundError);
      return NextResponse.json(
        { error: "Не удалось загрузить текущий раунд." },
        { status: 500 }
      );
    }

    const currentRound = session.current_round;
    const blockStart = getBlockStart(currentRound);
    const blockEnd = getBlockEnd(currentRound, session.total_rounds);

    const imageUrl = supabaseAdmin.storage
      .from("avito-photos")
      .getPublicUrl(round.image_path).data.publicUrl;

    // ЭТАП 1. Сбор объявлений.
    if (session.phase === "collecting_answers") {
      const { data: players, error: playersError } = await supabaseAdmin
        .from("players")
        .select("id")
        .eq("room_id", room.id)
        .eq("is_playing", true);

      if (playersError) {
        console.error("Avito players error:", playersError);
        return NextResponse.json(
          { error: "Не удалось проверить участников." },
          { status: 500 }
        );
      }

      const { data: answers, error: answersError } = await supabaseAdmin
        .from("avito_answers")
        .select("id")
        .eq("round_id", round.id);

      if (answersError) {
        console.error("Avito answers error:", answersError);
        return NextResponse.json(
          { error: "Не удалось проверить объявления." },
          { status: 500 }
        );
      }

      const submittedCount = (answers ?? []).length;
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
              .from("avito_rounds")
              .select("id")
              .eq("game_session_id", session.id)
              .eq("round_number", blockStart)
              .maybeSingle();

            if (firstVotingRound) {
              await setRoundStatus(firstVotingRound.id, "voting");
            }
          } else {
            const { data: nextRoundData } = await supabaseAdmin
              .from("avito_rounds")
              .select("id")
              .eq("game_session_id", session.id)
              .eq("round_number", nextRound)
              .maybeSingle();

            if (nextRoundData) {
              await setRoundStatus(nextRoundData.id, "collecting_answers");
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
        imageUrl,
        submittedAnswers: submittedCount,
        requiredAnswers: requiredCount,
        answerTimer: {
          duration: ANSWER_DURATION,
          remaining: Math.max(0, ANSWER_DURATION - elapsed),
          expired: false,
        },
      });
    }

    // ЭТАП 2. Голосование.
    if (session.phase === "voting") {
      const { data: players, error: playersError } = await supabaseAdmin
        .from("players")
        .select("id, last_seen_at")
        .eq("room_id", room.id)
        .eq("is_playing", true);

      if (playersError) {
        console.error("Avito voting players error:", playersError);
        return NextResponse.json(
          { error: "Не удалось проверить участников." },
          { status: 500 }
        );
      }

      const activeSince = Date.now() - PLAYER_ACTIVE_WINDOW;

      const eligibleVoterIds = (players ?? [])
        .filter((item) => {
          if (!item.last_seen_at) return false;
          const lastSeen = new Date(item.last_seen_at).getTime();
          return Number.isFinite(lastSeen) && lastSeen >= activeSince;
        })
        .map((item) => item.id);

      const eligibleVoterSet = new Set(eligibleVoterIds);

      const { data: votes, error: votesError } = await supabaseAdmin
        .from("avito_votes")
        .select("voter_id")
        .eq("round_id", round.id);

      if (votesError) {
        console.error("Avito votes error:", votesError);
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
        imageUrl,
        votesReceived: voteCount,
        votesRequired: eligibleVoters,
        votingTimer: {
          duration: VOTING_DURATION,
          remaining: Math.max(0, VOTING_DURATION - elapsed),
          expired: false,
        },
      });
    }

    // ЭТАП 3. Раскрытие авторов и результатов.
    if (session.phase === "reveal") {
      const { error: awardError } = await supabaseAdmin.rpc(
        "award_avito_round",
        {
          p_game_session_id: session.id,
          p_round_id: round.id,
        }
      );

      if (awardError) {
        console.error("Avito award error:", awardError);
        return NextResponse.json(
          { error: "Не удалось начислить очки." },
          { status: 500 }
        );
      }

      const { data: answers, error: answersError } = await supabaseAdmin
        .from("avito_answers")
        .select("id, title, description, player_id")
        .eq("round_id", round.id);

      if (answersError) {
        console.error("Avito reveal answers error:", answersError);
        return NextResponse.json(
          { error: "Не удалось загрузить объявления." },
          { status: 500 }
        );
      }

      const { data: votes, error: votesError } = await supabaseAdmin
        .from("avito_votes")
        .select("answer_id, voter_id")
        .eq("round_id", round.id);

      if (votesError) {
        console.error("Avito reveal votes error:", votesError);
        return NextResponse.json(
          { error: "Не удалось загрузить голоса." },
          { status: 500 }
        );
      }

      const playerIds = [
        ...new Set((answers ?? []).map((answer) => answer.player_id)),
      ];

      const { data: authors, error: authorsError } = playerIds.length
        ? await supabaseAdmin
            .from("players")
            .select("id, nickname")
            .in("id", playerIds)
        : { data: [] };

      if (authorsError) {
        console.error("Avito authors error:", authorsError);
      }

      const voterIds = [
        ...new Set((votes ?? []).map((vote) => vote.voter_id)),
      ];

      const { data: voters, error: votersError } = voterIds.length
        ? await supabaseAdmin
            .from("players")
            .select("id, nickname")
            .in("id", voterIds)
        : { data: [] };

      if (votersError) {
        console.error("Avito voters error:", votersError);
      }

      const authorMap = new Map(
        (authors ?? []).map((item) => [item.id, item.nickname])
      );

      const voterMap = new Map(
        (voters ?? []).map((item) => [item.id, item.nickname])
      );

      const revealedAnswers = (answers ?? [])
        .map((answer) => {
          const answerVotes = (votes ?? []).filter(
            (vote) => vote.answer_id === answer.id
          );

          return {
            id: answer.id,
            title: answer.title,
            description: answer.description,
            author: authorMap.get(answer.player_id) ?? "Игрок",
            isOwn: answer.player_id === playerIds.find(
              (id) => id === answer.player_id
            ),
            votesCount: answerVotes.length,
            points: answerVotes.length * 50,
            voters: answerVotes.map(
              (vote) => voterMap.get(vote.voter_id) ?? "Игрок"
            ),
          };
        })
        .sort((a, b) => b.votesCount - a.votesCount);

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
                "Avito room results update error:",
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

          const { data: nextRoundData } = await supabaseAdmin
            .from("avito_rounds")
            .select("id")
            .eq("game_session_id", session.id)
            .eq("round_number", nextRound)
            .maybeSingle();

          if (nextRoundData) {
            await setRoundStatus(
              nextRoundData.id,
              nextPhase === "voting" ? "voting" : "collecting_answers"
            );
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
        imageUrl,
        answers: revealedAnswers,
        revealTimer: {
          duration: REVEAL_DURATION,
          remaining: Math.max(0, REVEAL_DURATION - elapsed),
          expired: false,
        },
      });
    }

    return NextResponse.json({
      active: true,
      phase: session.phase,
      currentRound: session.current_round,
      totalRounds: session.total_rounds,
    });
  } catch (error) {
    console.error("Avito state API error:", error);

    return NextResponse.json(
      { error: "Ошибка игрового состояния Avito." },
      { status: 500 }
    );
  }
}
