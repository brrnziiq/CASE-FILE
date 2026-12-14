
import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { supabaseAdmin } from "./supabaseAdmin";

const COOKIE_NAME = "case_file_session";
const SESSION_DURATION_DAYS = 30;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createPlayerSession(playerId: string) {
  const token = randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);

  const expiresAt = new Date(
    Date.now() + SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000
  );

  const { error } = await supabaseAdmin
    .from("player_sessions")
    .insert({
      player_id: playerId,
      token_hash: tokenHash,
      expires_at: expiresAt.toISOString(),
    });

  if (error) {
    console.error("Player session creation error:", error);
    throw new Error("Не удалось создать сессию игрока.");
  }

  const cookieStore = await cookies();

  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function getCurrentPlayer() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;

  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    return null;
  }

  const tokenHash = hashToken(token);

  const { data: session, error } = await supabaseAdmin
    .from("player_sessions")
    .select("player_id, expires_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (error || !session) {
    return null;
  }

  if (new Date(session.expires_at).getTime() <= Date.now()) {
    await supabaseAdmin
      .from("player_sessions")
      .delete()
      .eq("token_hash", tokenHash);

    return null;
  }

  const { data: player, error: playerError } = await supabaseAdmin
    .from("players")
    .select("id, room_id, nickname, role, is_ready, is_playing, coins")
    .eq("id", session.player_id)
    .maybeSingle();

  if (playerError || !player) {
    return null;
  }

  return player;
}

export async function deleteCurrentPlayerSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;

  if (token && /^[a-f0-9]{64}$/.test(token)) {
    await supabaseAdmin
      .from("player_sessions")
      .delete()
      .eq("token_hash", hashToken(token));
  }

  cookieStore.delete(COOKIE_NAME);
}
