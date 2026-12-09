// Shared between the envelope and the music button: the envelope tap is the user gesture that lets audio start.
let audio: HTMLAudioElement | null = null;
const listeners = new Set<(playing: boolean) => void>();

export function registerAudio(a: HTMLAudioElement | null) {
  audio = a;
  if (a) {
    a.onplay = () => listeners.forEach((f) => f(true));
    a.onpause = () => listeners.forEach((f) => f(false));
  }
}
export function onPlaying(f: (playing: boolean) => void) { listeners.add(f); return () => { listeners.delete(f); }; }

const OFF_KEY = 'wd-music-off';
export function guestTurnedOff() { try { return localStorage.getItem(OFF_KEY) === '1'; } catch { return false; } }
export function rememberOff(off: boolean) { try { if (off) localStorage.setItem(OFF_KEY, '1'); else localStorage.removeItem(OFF_KEY); } catch { /* private mode */ } }

/** Call synchronously inside a click/tap handler. */
export function startMusic(auto: boolean) {
  if (!audio || (auto && guestTurnedOff())) return;
  audio.volume = 0.7;
  void audio.play().catch(() => null);
}
export function toggleMusic() {
  if (!audio) return;
  if (audio.paused) { rememberOff(false); void audio.play().catch(() => null); }
  else { rememberOff(true); audio.pause(); }
}
