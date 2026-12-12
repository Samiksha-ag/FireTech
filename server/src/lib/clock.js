// The only place real time enters the server. game/, matchmaking/ and
// tournaments/ never read the clock; they are handed `now`.

export const systemClock = Object.freeze({ now: () => Date.now() });

export class FakeClock {
  constructor(start = 0) {
    this.t = start;
  }
  now() {
    return this.t;
  }
  advance(ms) {
    this.t += ms;
    return this.t;
  }
}
