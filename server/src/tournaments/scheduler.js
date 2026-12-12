// Scheduled transitions are rows with a dueAt, not setTimeouts, so they survive
// a restart. A sweeper picks up anything due; handlers must be idempotent
// because a crash between "run" and "mark done" will run a job twice.

export const SWEEP_INTERVAL_MS = 10_000;

/** In-memory job store with the same interface the Mongo-backed one will have. */
export class InMemoryJobStore {
  #jobs = new Map();

  /** Job ids are deterministic, so scheduling the same transition twice is harmless. */
  upsert(job) {
    if (this.#jobs.get(job.id)?.done) return;
    this.#jobs.set(job.id, { ...job, done: false });
  }

  due(now) {
    return [...this.#jobs.values()].filter((j) => !j.done && j.dueAt <= now).sort((a, b) => a.dueAt - b.dueAt);
  }

  markDone(id) {
    const job = this.#jobs.get(id);
    if (job) job.done = true;
  }
}

/** @returns {{ job: object, events: object[] }[]} */
export function sweep({ store, now, handle }) {
  const ran = [];
  for (const job of store.due(now)) {
    ran.push({ job, events: handle(job, now) });
    store.markDone(job.id);
  }
  return ran;
}
