
import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../lib/supabaseAdmin";
import { getCurrentPlayer } from "../../lib/playerSession";

export async function POST() {
  try {
    const player = await getCurrentPlayer();

    if (!player) {
      return NextResponse.json(
        { error: "Сессия игрока не найдена." },
        { status: 401 }
      );
    }

    const { error } = await supabaseAdmin
      .from("players")
      .update({ last_seen_at: new Date().toISOString() })
      .eq("id", player.id);

    if (error) {
      console.error("Heartbeat error:", error);
      return NextResponse.json(
        { error: "Не удалось обновить активность." },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Heartbeat error:", error);

    return NextResponse.json(
      { error: "Ошибка обновления активности." },
      { status: 500 }
    );
  }
}
