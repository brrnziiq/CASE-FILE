
import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";

const ANSWER_DURATION = 120_000;
const VOTING_DURATION = 120_000;
const REVEAL_DURATION = 15_000;

type Ctx = { params: Promise<{ code: string }> };
type Session = {
  id: string;
  status: string;
  current_round: number;
  total_rounds: number;
  phase: string;
  phase_started_at: string | null;
};

async function transition(session: Session, updates: Record<string, unknown>) {
  let q = supabaseAdmin.from("game_sessions").update(updates)
    .eq("id", session.id).eq("status", session.status)
    .eq("phase", session.phase).eq("current_round", session.current_round);

  q = session.phase_started_at
    ? q.eq("phase_started_at", session.phase_started_at)
    : q.is("phase_started_at", null);

  const { data, error } = await q.select("id").maybeSingle();

  if (error) throw new Error("Не удалось переключить этап игры.");
  return Boolean(data);
}

async function awardBatch(sessionId: string, batch: number, roomId: string) {
  const { data: entries, error: entriesError } = await supabaseAdmin
    .from("who_did_it_entries")
    .select("id, player_id")
    .eq("game_session_id", sessionId)
    .eq("batch_number", batch);

  if (entriesError) throw new Error("Не удалось получить ответы для подсчёта.");

  const { data: votes, error: votesError } = await supabaseAdmin
    .from("who_did_it_votes")
    .select("entry_id")
    .eq("game_session_id", sessionId)
    .eq("batch_number", batch);

  if (votesError) throw new Error("Не удалось получить голоса.");

  const counts = new Map<string, number>();

  for (const vote of votes ?? []) {
    counts.set(vote.entry_id, (counts.get(vote.entry_id) ?? 0) + 1);
  }

  const pointsByPlayer = new Map<string, number>();

  for (const entry of entries ?? []) {
    const received = counts.get(entry.id) ?? 0;
    const points = received * 50;

    pointsByPlayer.set(
      entry.player_id,
      (pointsByPlayer.get(entry.player_id) ?? 0) + points
    );
  }

  const awards = [...pointsByPlayer.entries()].map(([player_id, points]) => ({
    game_session_id: sessionId,
    batch_number: batch,
    player_id,
    points,
  }));

  if (awards.length) {
    const { error } = await supabaseAdmin
      .from("who_did_it_awards")
      .upsert(awards, {
        onConflict: "game_session_id,batch_number,player_id",
      });

    if (error) throw new Error("Не удалось сохранить очки.");

    for (const award of awards) {
      const { data: player } = await supabaseAdmin
        .from("players")
        .select("coins")
        .eq("id", award.player_id)
        .maybeSingle();

      await supabaseAdmin
        .from("players")
        .update({
          coins: Number(player?.coins ?? 0) + award.points,
        })
        .eq("id", award.player_id);
    }
  }
}

export async function GET(_request: Request, { params }: Ctx) {
  try {
    const { code } = await params;

    const { data: room, error: roomError } = await supabaseAdmin
      .from("rooms")
      .select("id")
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
      .select("id,status,current_round,total_rounds,phase,phase_started_at")
      .eq("room_id", room.id)
      .eq("game_type", "who_did_it")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (sessionError || !session) {
      return NextResponse.json({ active: false, phase: "waiting" });
    }

    if (session.status === "finished" || session.phase === "finished") {
      return NextResponse.json({
        active: false,
        phase: "finished",
        currentRound: 3,
        totalRounds: 3,
      });
    }

    const elapsed = Math.max(
      0,
      Date.now() -
        (session.phase_started_at
          ? new Date(session.phase_started_at).getTime()
          : Date.now())
    );

    const batch = session.current_round;

    const { data: entries, error: entriesError } = await supabaseAdmin
      .from("who_did_it_entries")
      .select("id,player_id,question,answer,situation,display_order")
      .eq("game_session_id", session.id)
      .eq("batch_number", batch)
      .order("display_order");

    if (entriesError || !entries) {
      return NextResponse.json(
        { error: "Не удалось загрузить задания." },
        { status: 500 }
      );
    }

    if (session.phase === "collecting_answers") {
      const { data: players } = await supabaseAdmin
        .from("players")
        .select("id")
        .eq("room_id", room.id)
        .eq("is_playing", true);

      const submitted = entries.filter((e) => Boolean(e.answer)).length;
      const required = (players ?? []).length;

      if ((required > 0 && submitted >= required) || elapsed >= ANSWER_DURATION) {
        const situations = (
          await import("../../../../../../data/context-lost-situations.json")
        ).default;

        const { data: existing } = await supabaseAdmin
          .from("who_did_it_entries")
          .select("situation")
          .eq("game_session_id", session.id);

        const used = new Set(
          (existing ?? []).map((e) => e.situation).filter(Boolean)
        );

        const available = situations.filter(
          (s: string) => !used.has(s)
        );

        const shuffled = [...available].sort(() => Math.random() - 0.5);
        let cursor = 0;

        for (const entry of entries.filter((e) => e.answer)) {
          const situation = shuffled[cursor++];

          if (situation) {
            await supabaseAdmin
              .from("who_did_it_entries")
              .update({ situation })
              .eq("id", entry.id);
          }
        }

        const advanced = await transition(session, {
          phase: "voting",
          phase_started_at: new Date().toISOString(),
        });

        return NextResponse.json({
          active: true,
          phase: advanced ? "voting" : "collecting_answers",
          currentRound: batch,
          totalRounds: 3,
          submittedAnswers: submitted,
          requiredAnswers: required,
        });
      }

      return NextResponse.json({
        active: true,
        phase: "collecting_answers",
        currentRound: batch,
        totalRounds: 3,
        submittedAnswers: submitted,
        requiredAnswers: required,
        answerTimer: {
          duration: ANSWER_DURATION,
          remaining: Math.max(0, ANSWER_DURATION - elapsed),
        },
      });
    }

    if (session.phase === "voting") {
      const { data: votes } = await supabaseAdmin
        .from("who_did_it_votes")
        .select("voter_id")
        .eq("game_session_id", session.id)
        .eq("batch_number", batch);

      const { data: players } = await supabaseAdmin
        .from("players")
        .select("id")
        .eq("room_id", room.id)
        .eq("is_playing", true);

      const allVoted =
        (players ?? []).length > 0 &&
        (votes ?? []).length >= (players ?? []).length;

      if (allVoted || elapsed >= VOTING_DURATION) {
        const advanced = await transition(session, {
          phase: "reveal",
          phase_started_at: new Date().toISOString(),
        });

        if (advanced) await awardBatch(session.id, batch, room.id);

        return NextResponse.json({
          active: true,
          phase: advanced ? "reveal" : "voting",
          currentRound: batch,
          totalRounds: 3,
        });
      }

      return NextResponse.json({
        active: true,
        phase: "voting",
        currentRound: batch,
        totalRounds: 3,
        votesReceived: (votes ?? []).length,
        votesRequired: (players ?? []).length,
        votingTimer: {
          duration: VOTING_DURATION,
          remaining: Math.max(0, VOTING_DURATION - elapsed),
        },
        answers: entries
          .filter((e) => Boolean(e.answer))
          .map((e) => ({
            id: e.id,
            text: e.answer,
            situation: e.situation,
            author: null,
            votes: null,
          })),
      });
    }

    if (session.phase === "reveal") {
      const { data: votes } = await supabaseAdmin
        .from("who_did_it_votes")
        .select("entry_id,voter_id")
        .eq("game_session_id", session.id)
        .eq("batch_number", batch);

      const { data: players } = await supabaseAdmin
        .from("players")
        .select("id,nickname")
        .eq("room_id", room.id);

      const names = new Map(
        (players ?? []).map((p) => [p.id, p.nickname])
      );

      const voteCounts = new Map<string, string[]>();

      for (const vote of votes ?? []) {
        const list = voteCounts.get(vote.entry_id) ?? [];
        list.push(names.get(vote.voter_id) ?? "Игрок");
        voteCounts.set(vote.entry_id, list);
      }

      const revealed = entries
        .filter((e) => Boolean(e.answer))
        .map((e) => ({
          id: e.id,
          text: e.answer,
          situation: e.situation,
          author: names.get(e.player_id) ?? "Игрок",
          voters: voteCounts.get(e.id) ?? [],
          votes: (voteCounts.get(e.id) ?? []).length,
        }));

      if (elapsed >= REVEAL_DURATION) {
        const last = batch >= 3;

        const advanced = await transition(
          session,
          last
            ? {
                phase: "finished",
                status: "finished",
                phase_started_at: new Date().toISOString(),
              }
            : {
                phase: "collecting_answers",
                current_round: batch + 1,
                phase_started_at: new Date().toISOString(),
              }
        );

        if (advanced && last) {
          await supabaseAdmin
            .from("rooms")
            .update({ status: "results" })
            .eq("id", room.id);
        }

        return NextResponse.json({
          active: !last,
          phase: advanced
            ? last
              ? "finished"
              : "collecting_answers"
            : "reveal",
          currentRound: batch,
          totalRounds: 3,
        });
      }

      return NextResponse.json({
        active: true,
        phase: "reveal",
        currentRound: batch,
        totalRounds: 3,
        answers: revealed,
      });
    }

    return NextResponse.json({
      active: true,
      phase: session.phase,
      currentRound: batch,
      totalRounds: 3,
    });
  } catch (error) {
    console.error("Who did it state error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Ошибка сервера.",
      },
      { status: 500 }
    );
  }
}
