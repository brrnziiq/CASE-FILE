import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../../lib/supabaseAdmin";
import { getCurrentPlayer } from "../../../../lib/playerSession";

export async function GET() {
  try {
    const player = await getCurrentPlayer();

    if (!player) {
      return NextResponse.json(
        { error: "Необходимо войти в комнату." },
        { status: 401 }
      );
    }

    const { data: session } = await supabaseAdmin
      .from("game_sessions")
      .select("id,current_round,total_rounds,phase,status")
      .eq("room_id", player.room_id)
      .eq("game_type", "who_did_it")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!session) {
      return NextResponse.json({ phase: "waiting", answers: [] });
    }

    if (
      session.phase !== "voting" &&
      session.phase !== "reveal" &&
      session.phase !== "finished"
    ) {
      return NextResponse.json({
        phase: session.phase,
        currentRound: session.current_round,
        totalRounds: 3,
        answers: [],
      });
    }

    const { data: entries } = await supabaseAdmin
      .from("who_did_it_entries")
      .select("id,player_id,answer,situation,display_order")
      .eq("game_session_id", session.id)
      .eq("batch_number", session.current_round)
      .order("display_order");

    const { data: ownVote } = await supabaseAdmin
      .from("who_did_it_votes")
      .select("entry_id")
      .eq("game_session_id", session.id)
      .eq("batch_number", session.current_round)
      .eq("voter_id", player.id)
      .maybeSingle();

    const revealed =
      session.phase === "reveal" || session.phase === "finished";

    let authors = new Map<string, string>();
    let voteMap = new Map<string, string[]>();

    if (revealed) {
      const { data: people } = await supabaseAdmin
        .from("players")
        .select("id,nickname")
        .eq("room_id", player.room_id);

      authors = new Map(
        (people ?? []).map((p) => [p.id, p.nickname])
      );

      const { data: votes } = await supabaseAdmin
        .from("who_did_it_votes")
        .select("entry_id,voter_id")
        .eq("game_session_id", session.id)
        .eq("batch_number", session.current_round);

      for (const v of votes ?? []) {
        const list = voteMap.get(v.entry_id) ?? [];
        list.push(authors.get(v.voter_id) ?? "Игрок");
        voteMap.set(v.entry_id, list);
      }
    }

    const submittedEntries = (entries ?? []).filter((entry) =>
      Boolean(entry.answer)
    );

    return NextResponse.json({
      phase: session.phase,
      currentRound: session.current_round,
      totalRounds: 3,
      hasVoted: Boolean(ownVote),
      selectedEntryId: ownVote?.entry_id ?? null,
      revealed,
      answers: submittedEntries.map((e) => ({
        id: e.id,
        text: e.answer,
        situation: e.situation,
        isOwn: e.player_id === player.id,
        author: revealed
          ? authors.get(e.player_id) ?? "Игрок"
          : null,
        votes: revealed ? voteMap.get(e.id)?.length ?? 0 : null,
        voters: revealed ? voteMap.get(e.id) ?? [] : [],
      })),
    });
  } catch (error) {
    console.error("Who did it voting error:", error);

    return NextResponse.json(
      { error: "Не удалось загрузить варианты." },
      { status: 500 }
    );
  }
}