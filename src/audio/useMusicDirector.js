/**
 * Hook: sceglie la musica dalla fase del gioco (menu, preparazione, partita) e suona
 * lo stacco di fine partita una volta per ogni ingresso in `gameOver`.
 */

import { useEffect, useRef } from 'react';
import { musicTrackForPhase, stingerForResult } from './musicCatalog.js';
import { playMusicStinger, setMusicTrack } from './musicBus.js';

/**
 * @param {{
 *   gamePhase: string,
 *   gameResult?: { winner?: string, spectate?: boolean }|null,
 * }} opts
 */
export function useMusicDirector({ gamePhase, gameResult = null }) {
  const stingerPlayedRef = useRef(false);
  const hasResult = gameResult != null;
  const winner = gameResult?.winner ?? null;
  const spectate = Boolean(gameResult?.spectate);

  useEffect(() => {
    if (gamePhase !== 'gameOver') {
      stingerPlayedRef.current = false;
      const track = musicTrackForPhase(gamePhase);
      // fasi di passaggio (caricamenti): resta il brano che c'era
      if (track !== undefined) setMusicTrack(track);
      return;
    }
    if (stingerPlayedRef.current) return;
    // il risultato può arrivare un render dopo la fase: si aspetta di averlo
    if (!hasResult) return;
    stingerPlayedRef.current = true;
    playMusicStinger(stingerForResult({ winner, spectate }));
  }, [gamePhase, hasResult, winner, spectate]);
}
