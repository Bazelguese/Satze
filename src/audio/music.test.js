import test from 'node:test';
import assert from 'node:assert/strict';

import {
  MUSIC_STINGER,
  MUSIC_TRACK,
  musicTrackForPhase,
  resolveMusicSrc,
  stingerForResult,
} from './musicCatalog.js';
import { normalizeAudioSettings, DEFAULT_AUDIO_SETTINGS } from './audioPreferences.js';
import {
  __resetMusicBusForTests,
  getRequestedMusicTrack,
  playMusicStinger,
  setMusicTrack,
  stopMusic,
} from './musicBus.js';

test('musica: brano per fase', () => {
  for (const p of ['menu', 'options', 'gallery', 'campaignHub', 'tournamentHub', 'multiplayerLobby']) {
    assert.equal(musicTrackForPhase(p), MUSIC_TRACK.MENU, p);
  }
  for (const p of ['selectArmy', 'selectDeck', 'deckManager', 'previewDeck', 'onlineDeckReady']) {
    assert.equal(musicTrackForPhase(p), MUSIC_TRACK.SELECTION, p);
  }
  for (const p of ['shuffleDeal', 'selectAgent', 'selectField', 'battle', 'result']) {
    assert.equal(musicTrackForPhase(p), MUSIC_TRACK.MATCH, p);
  }
  // caricamenti e fine partita non cambiano brano da soli
  for (const p of ['duelLoading', 'campaignLoading', 'gameOver', 'boh']) {
    assert.equal(musicTrackForPhase(p), undefined, p);
  }
});

test('musica: stacco di fine partita', () => {
  assert.equal(stingerForResult({ winner: 'player' }), MUSIC_STINGER.VICTORY);
  assert.equal(stingerForResult({ winner: 'enemy' }), MUSIC_STINGER.DEFEAT);
  assert.equal(stingerForResult({ winner: 'draw' }), null);
  assert.equal(stingerForResult({ winner: 'player', spectate: true }), null);
  assert.equal(stingerForResult(null), null);
});

test('musica: brano senza file = nessuna richiesta', () => {
  assert.equal(resolveMusicSrc(MUSIC_TRACK.MENU, { [MUSIC_TRACK.MENU]: null }), null);
  assert.match(
    resolveMusicSrc(MUSIC_TRACK.MENU, { [MUSIC_TRACK.MENU]: 'audio/music/menu.mp3' }),
    /audio\/music\/menu\.mp3$/,
  );
  assert.equal(resolveMusicSrc(null), null);
});

test('prefs: volume e muto della musica, anche da salvataggi vecchi', () => {
  assert.equal(DEFAULT_AUDIO_SETTINGS.musicMuted, false);
  assert.equal(DEFAULT_AUDIO_SETTINGS.musicVolume, 0.5);
  const old = normalizeAudioSettings({ schemaVersion: 1, muted: true, sfxVolume: 0.3 });
  assert.equal(old.muted, true);
  assert.equal(old.sfxVolume, 0.3);
  assert.equal(old.musicMuted, false);
  assert.equal(old.musicVolume, 0.5);
  assert.equal(normalizeAudioSettings({ musicVolume: 3 }).musicVolume, 1);
  assert.equal(normalizeAudioSettings({ musicVolume: -1 }).musicVolume, 0);
  assert.equal(normalizeAudioSettings({ musicMuted: 1 }).musicMuted, true);
});

test('musicBus: senza Audio (node) non lancia e ricorda il brano richiesto', () => {
  __resetMusicBusForTests();
  setMusicTrack(MUSIC_TRACK.MENU);
  assert.equal(getRequestedMusicTrack(), MUSIC_TRACK.MENU);
  playMusicStinger(MUSIC_STINGER.VICTORY);
  assert.equal(getRequestedMusicTrack(), null);
  setMusicTrack(MUSIC_TRACK.MATCH);
  stopMusic(0);
  assert.equal(getRequestedMusicTrack(), null);
  __resetMusicBusForTests();
});
