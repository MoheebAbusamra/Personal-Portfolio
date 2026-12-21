/**
 * Chess.com ratings, fetched once at build time from the public API.
 * The page never depends on it: on any failure the section shows the
 * profile link without numbers.
 */
export interface ChessStats {
  rapid: number | null;
  blitz: number | null;
  rapidBest: number | null;
  gamesPlayed: number;
}

interface ModeStats {
  last?: { rating?: number };
  best?: { rating?: number };
  record?: { win?: number; loss?: number; draw?: number };
}

const games = (m?: ModeStats) =>
  m?.record ? (m.record.win ?? 0) + (m.record.loss ?? 0) + (m.record.draw ?? 0) : 0;

export async function getChessStats(username: string): Promise<ChessStats | null> {
  try {
    const res = await fetch(`https://api.chess.com/pub/player/${username.toLowerCase()}/stats`, {
      headers: { 'User-Agent': 'portfolio-site-build' },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Record<string, ModeStats | undefined>;
    const rapid = data['chess_rapid'];
    const blitz = data['chess_blitz'];
    return {
      rapid: rapid?.last?.rating ?? null,
      blitz: blitz?.last?.rating ?? null,
      rapidBest: rapid?.best?.rating ?? null,
      gamesPlayed: games(rapid) + games(blitz) + games(data['chess_bullet']) + games(data['chess_daily']),
    };
  } catch {
    return null;
  }
}
