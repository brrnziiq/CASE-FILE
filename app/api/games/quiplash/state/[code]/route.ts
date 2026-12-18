
import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";

const ANSWER_DURATION = 120_000;
const PRESENTATION_DURATION = 7000;
const REVEAL_DURATION = 8000;
const PLAYER_ACTIVE_WINDOW = 45_000;

type PageProps = {
  params: Promise<{ code: string }>;
};

type Session = {
  id: string;
  status: string;
  current_round: number;
  total_rounds: number;
  phase: string;
  current_pair_order: number;
  phase_started_at: string | null;
};

type SessionUpdates = {
  phase?: string;
  status?: string;
  current_round?: number;
  current_pair_order?: number;
  phase_started_at?: string;
};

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
    .eq("current_round", session.current_round)
    .eq("current_pair_order", session.current_pair_order);

  if (session.phase_started_at) {
    query = query.eq("phase_started_at", session.phase_started_at);
  } else {
    query = query.is("phase_started_at", null);
  }

  const { data, error } = await query.select("id").maybeSingle();

  if (error) {
    console.error("Quiplash transition error:", error);
    throw new Error("Не удалось переключить этап игры.");
  }

  return Boolean(data);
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

    const { data: session, error: sessionError } =
      await supabaseAdmin
        .from("game_sessions")
        .select(
          "id, status, current_round, total_rounds, phase, current_pair_order, phase_started_at"
        )
        .eq("room_id", room.id)
        .eq("game_type", "quiplash")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

    if (sessionError) {
      console.error("Quiplash session error:", sessionError);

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

    if (
      session.status === "finished" ||
      session.phase === "finished"
    ) {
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

    const { data: roundRows, error: roundsError } =
      await supabaseAdmin
        .from("quiplash_rounds")
        .select(
          "id, round_number, pair_number, display_order, question, player_a_id, player_b_id, status"
        )
        .eq("game_session_id", session.id)
        .eq("round_number", session.current_round)
        .order("display_order");

    if (roundsError) {
      console.error("Quiplash rounds error:", roundsError);

      return NextResponse.json(
        { error: "Не удалось загрузить пары." },
        { status: 500 }
      );
    }

    const rounds = roundRows ?? [];
    const pairCount = rounds.length;

    if (pairCount === 0) {
      return NextResponse.json(
        { error: "В текущем цикле не найдены пары." },
        { status: 500 }
      );
    }

    // ЭТАП 1. Сбор ответов с общим таймером.
    if (session.phase === "collecting_answers") {
      const { data: allAnswers, error: answersError } =
        await supabaseAdmin
          .from("quiplash_answers")
          .select("round_id, player_id")
          .in("round_id", rounds.map((round) => round.id));

      if (answersError) {
        console.error("Cycle answers error:", answersError);

        return NextResponse.json(
          { error: "Не удалось проверить ответы." },
          { status: 500 }
        );
      }

      const answerCounts = new Map<string, number>();

      for (const item of allAnswers ?? []) {
        answerCounts.set(
          item.round_id,
          (answerCounts.get(item.round_id) ?? 0) + 1
        );
      }

      const answeredPairs = rounds.filter(
        (round) => (answerCounts.get(round.id) ?? 0) >= 2
      ).length;

      const allAnswered = answeredPairs === pairCount;
      const timerExpired = elapsed >= ANSWER_DURATION;

      if (allAnswered || timerExpired) {
        // По окончании времени закрываем пары,
        // в которых не хватает ответов.
        if (timerExpired && !allAnswered) {
          const incompleteRoundIds = rounds
            .filter(
              (round) => (answerCounts.get(round.id) ?? 0) < 2
            )
            .map((round) => round.id);

          if (incompleteRoundIds.length > 0) {
            const { error: closeError } = await supabaseAdmin
              .from("quiplash_rounds")
              .update({ status: "voting" })
              .in("id", incompleteRoundIds)
              .eq("status", "answering");

            if (closeError) {
              console.error("Closing incomplete pairs error:", closeError);

              return NextResponse.json(
                { error: "Не удалось завершить сбор ответов." },
                { status: 500 }
              );
            }
          }
        }

        const started = await claimTransition(session, {
          phase: "presenting",
          current_pair_order: 1,
          phase_started_at: new Date().toISOString(),
        });

        return NextResponse.json({
          active: true,
          phase: started ? "presenting" : "collecting_answers",
          currentRound: session.current_round,
          totalRounds: session.total_rounds,
          currentPairOrder: 1,
          totalPairs: pairCount,
          answerTimer: {
            duration: ANSWER_DURATION,
            remaining: 0,
            expired: timerExpired,
          },
        });
      }

      return NextResponse.json({
        active: true,
        phase: "collecting_answers",
        currentRound: session.current_round,
        totalRounds: session.total_rounds,
        answeredPairs,
        totalPairs: pairCount,
        answerTimer: {
          duration: ANSWER_DURATION,
          remaining: Math.max(0, ANSWER_DURATION - elapsed),
          expired: false,
        },
      });
    }

    const currentPair = rounds.find(
      (round) => round.display_order === session.current_pair_order
    );

    if (!currentPair) {
      return NextResponse.json(
        { error: "Текущая пара не найдена." },
        { status: 500 }
      );
    }

    const { data: answers, error: answersError } =
      await supabaseAdmin
        .from("quiplash_answers")
        .select("id, answer, player_id")
        .eq("round_id", currentPair.id)
        .order("created_at", { ascending: true });

    if (answersError) {
      console.error("Current pair answers error:", answersError);

      return NextResponse.json(
        { error: "Не удалось загрузить ответы." },
        { status: 500 }
      );
    }

    const safeAnswers = (answers ?? []).map((answer) => ({
      id: answer.id,
      text: answer.answer,
    }));

    // ЭТАП 2. Показываем вопрос и ответы.
    if (session.phase === "presenting") {
      if (elapsed >= PRESENTATION_DURATION) {
        const started = await claimTransition(session, {
          phase: "voting",
          phase_started_at: new Date().toISOString(),
        });

        if (started) {
          const { error: updateError } = await supabaseAdmin
            .from("quiplash_rounds")
            .update({ status: "voting" })
            .eq("id", currentPair.id)
            .neq("status", "results");

          if (updateError) {
            console.error("Round voting status error:", updateError);
          }
        }

        return NextResponse.json({
          active: true,
          phase: started ? "voting" : "presenting",
          currentRound: session.current_round,
          totalRounds: session.total_rounds,
          currentPairOrder: session.current_pair_order,
          totalPairs: pairCount,
        });
      }

      return NextResponse.json({
        active: true,
        phase: "presenting",
        currentRound: session.current_round,
        totalRounds: session.total_rounds,
        currentPairOrder: session.current_pair_order,
        totalPairs: pairCount,
        question: currentPair.question,
        answers: safeAnswers,
        missingAnswer: safeAnswers.length === 1,
      });
    }

    // ЭТАП 3. Голосование.
    if (session.phase === "voting") {
      const { data: players, error: playerError } =
        await supabaseAdmin
          .from("players")
          .select("id, last_seen_at")
          .eq("room_id", room.id)
          .eq("is_playing", true);

      if (playerError) {
        console.error("Player lookup error:", playerError);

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

          return (
            Number.isFinite(lastSeen) &&
            lastSeen >= activeSince &&
            player.id !== currentPair.player_a_id &&
            player.id !== currentPair.player_b_id
          );
        })
        .map((player) => player.id);

      const eligibleVoterSet = new Set(eligibleVoterIds);

      const { data: votes, error: voteError } =
        await supabaseAdmin
          .from("quiplash_votes")
          .select("voter_id")
          .eq("round_id", currentPair.id);

      if (voteError) {
        console.error("Vote lookup error:", voteError);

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

      const eligibleVoters = eligibleVoterIds.length;
      const voteCount = activeVotedIds.size;

      if (
        safeAnswers.length === 0 ||
        voteCount >= eligibleVoters
      ) {
        const started = await claimTransition(session, {
          phase: "reveal",
          phase_started_at: new Date().toISOString(),
        });

        if (started) {
          const { error: updateError } = await supabaseAdmin
            .from("quiplash_rounds")
            .update({
              status: "results",
              revealed_at: new Date().toISOString(),
            })
            .eq("id", currentPair.id)
            .eq("status", "voting");

          if (updateError) {
            console.error("Round reveal status error:", updateError);
          }
        }

        return NextResponse.json({
          active: true,
          phase: started ? "reveal" : "voting",
          currentRound: session.current_round,
          totalRounds: session.total_rounds,
          currentPairOrder: session.current_pair_order,
          totalPairs: pairCount,
        });
      }

      return NextResponse.json({
        active: true,
        phase: "voting",
        currentRound: session.current_round,
        totalRounds: session.total_rounds,
        currentPairOrder: session.current_pair_order,
        totalPairs: pairCount,
        question: currentPair.question,
        answers: safeAnswers,
        missingAnswer: safeAnswers.length === 1,
        votesReceived: voteCount,
        votesRequired: eligibleVoters,
      });
    }

    // ЭТАП 4. Раскрытие авторов и голосов.
    if (session.phase === "reveal") {
      if (elapsed >= REVEAL_DURATION) {
        const isLastPair =
          session.current_pair_order >= pairCount;

        const isLastRound =
          isLastPair &&
          session.current_round >= session.total_rounds;

        if (isLastRound) {
          const finished = await claimTransition(session, {
            phase: "finished",
            status: "finished",
            phase_started_at: new Date().toISOString(),
          });

          if (finished) {
            const { error: roomUpdateError } = await supabaseAdmin
              .from("rooms")
              .update({ status: "results" })
              .eq("id", room.id)
              .eq("status", "in_progress");

            if (roomUpdateError) {
              console.error("Room results update error:", roomUpdateError);
            }
          }

          return NextResponse.json({
            active: !finished,
            phase: finished ? "finished" : "reveal",
            currentRound: session.current_round,
            totalRounds: session.total_rounds,
          });
        }

        const nextRound = isLastPair
          ? session.current_round + 1
          : session.current_round;

        const nextPairOrder = isLastPair
          ? 1
          : session.current_pair_order + 1;

        const nextPhase = isLastPair
          ? "collecting_answers"
          : "presenting";

        const advanced = await claimTransition(session, {
          current_round: nextRound,
          current_pair_order: nextPairOrder,
          phase: nextPhase,
          phase_started_at: new Date().toISOString(),
        });

        return NextResponse.json({
          active: true,
          phase: advanced ? nextPhase : "reveal",
          currentRound: advanced
            ? nextRound
            : session.current_round,
          totalRounds: session.total_rounds,
          currentPairOrder: advanced
            ? nextPairOrder
            : session.current_pair_order,
          totalPairs: pairCount,
        });
      }

      const playerIds = (answers ?? []).map(
        (answer) => answer.player_id
      );

      const { data: authors, error: authorsError } =
        playerIds.length
          ? await supabaseAdmin
              .from("players")
              .select("id, nickname")
              .in("id", playerIds)
          : { data: [] };

      if (authorsError) {
        console.error("Authors lookup error:", authorsError);
      }

      const { data: votes, error: votesError } =
        await supabaseAdmin
          .from("quiplash_votes")
          .select("answer_id, voter_id")
          .eq("round_id", currentPair.id);

      if (votesError) {
        console.error("Reveal votes error:", votesError);
      }

      const voterIds = (votes ?? []).map(
        (vote) => vote.voter_id
      );

      const { data: voters, error: votersError } =
        voterIds.length
          ? await supabaseAdmin
              .from("players")
              .select("id, nickname")
              .in("id", voterIds)
          : { data: [] };

      if (votersError) {
        console.error("Voters lookup error:", votersError);
      }

      const authorMap = new Map(
        (authors ?? []).map((author) => [
          author.id,
          author.nickname,
        ])
      );

      const voterMap = new Map(
        (voters ?? []).map((voter) => [
          voter.id,
          voter.nickname,
        ])
      );

      const revealedAnswers = (answers ?? []).map((answer) => ({
        id: answer.id,
        text: answer.answer,
        author: authorMap.get(answer.player_id) ?? "Игрок",
        voters: (votes ?? [])
          .filter((vote) => vote.answer_id === answer.id)
          .map(
            (vote) => voterMap.get(vote.voter_id) ?? "Игрок"
          ),
      }));

      return NextResponse.json({
        active: true,
        phase: "reveal",
        currentRound: session.current_round,
        totalRounds: session.total_rounds,
        currentPairOrder: session.current_pair_order,
        totalPairs: pairCount,
        question: currentPair.question,
        answers: revealedAnswers,
        missingAnswer: revealedAnswers.length === 1,
      });
    }

    return NextResponse.json({
      active: true,
      phase: session.phase,
      currentRound: session.current_round,
      totalRounds: session.total_rounds,
      currentPairOrder: session.current_pair_order,
      totalPairs: pairCount,
    });
  } catch (error) {
    console.error("Quiplash state API error:", error);

    return NextResponse.json(
      { error: "Ошибка игрового состояния." },
      { status: 500 }
    );
  }
}
