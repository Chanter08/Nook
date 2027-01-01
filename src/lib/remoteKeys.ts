/** Buttons that keep going while held, with the shortest time between two presses in milliseconds. */
export const repeatEvery: Readonly<Record<string, number>> = {
  UP: 180, DOWN: 180, LEFT: 180, RIGHT: 180, VOLUMEUP: 180, VOLUMEDOWN: 180, CHANNELUP: 800, CHANNELDOWN: 800,
};
/** How long a finger rests on a button before it counts as holding. */
export const holdAfter = 400;
/** A repeat that takes longer than this ends the hold, because the TV can no longer keep up with the finger. */
export const slowAfter = 1500;
/** A hold never lasts longer, in case the release is never reported. */
export const longestHold = 15000;
const mostWaitingTaps = 3;

export type HoldEnd = "slow" | "failed" | "limit";
type Press = (key: string, signal?: AbortSignal) => Promise<boolean>;

/**
 * Sends remote buttons one at a time. A repeat is sent only after the previous one was answered and only
 * while the button is still held, so nothing is left waiting to run on after the release.
 * `press` resolves to false when the press did not work.
 */
export function createRemoteKeys() {
  let press: Press = async () => false, onHoldEnd: (reason: HoldEnd) => void = () => {};
  interface Hold { key: string; started: number; repeat?: AbortController; wake?: () => void }
  let hold: Hold | null = null, taps: string[] = [], running: Promise<void> | null = null;

  function release() {
    const ended = hold;
    hold = null;
    ended?.repeat?.abort();
    ended?.wake?.();
  }
  function endHold(reason: HoldEnd) { release(); onHoldEnd(reason); }

  async function holdOnce(current: Hold, first: boolean) {
    if (Date.now() - current.started >= longestHold) { endHold("limit"); return; }
    const began = Date.now();
    // The first press was asked for, so it is never taken back. Only repeats are.
    const repeat = first ? undefined : new AbortController();
    current.repeat = repeat;
    const timer = setTimeout(() => { if (hold === current) endHold("slow"); }, slowAfter);
    const worked = await press(current.key, repeat?.signal);
    clearTimeout(timer);
    current.repeat = undefined;
    if (hold !== current) return;
    if (!worked) { endHold("failed"); return; }
    const rest = repeatEvery[current.key] - (Date.now() - began);
    if (rest > 0) await new Promise<void>(resolve => {
      const pause = setTimeout(resolve, rest);
      current.wake = () => { clearTimeout(pause); resolve(); };
    });
  }
  async function run() {
    let last: Hold | null = null;
    while (taps.length || hold) {
      const tap = taps.shift();
      if (tap !== undefined) {
        const began = Date.now(), worked = await press(tap);
        // Late presses would surprise whoever is watching, so taps don't wait for a slow TV.
        if (!worked || Date.now() - began > slowAfter) taps = [];
      }
      else if (hold) { const current: Hold = hold; await holdOnce(current, last !== current); last = current; }
    }
  }
  function start() {
    running ??= run().finally(() => { running = null; if (taps.length || hold) start(); });
  }

  return {
    connect(send: Press, ended: (reason: HoldEnd) => void) { press = send; onHoldEnd = ended; },
    tap(key: string) { if (taps.length < mostWaitingTaps) taps.push(key); start(); },
    hold(key: string) {
      if (!(key in repeatEvery)) return;
      release();
      hold = { key, started: Date.now() };
      start();
    },
    release,
    /** Also forgets taps that were not sent yet. */
    cancel() { taps = []; release(); },
    /** Resolves once the press that is under way was answered. */
    async settled() { while (running) await running; },
  };
}
