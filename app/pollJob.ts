// Client helpers for searches that run as background jobs (see lib/jobs.ts).
export type JobStage = "collecting" | "scoring" | "drafting";

// Checks the job every few seconds until it is done. Resolves with its result,
// or throws with the message to show the person.
export async function pollJob<T>(jobId: string, onStage: (s: JobStage) => void): Promise<T> {
  let misses = 0;
  for (;;) {
    await new Promise((r) => setTimeout(r, 3000));
    let res: Response;
    try {
      res = await fetch(`/api/jobs/${jobId}`);
    } catch {
      // a short network drop: keep trying a few times
      if (++misses > 5) throw new Error("Lost the connection. Please check your internet and try again.");
      continue;
    }
    if (res.status === 404) throw new Error("That search is no longer available. Please start a new one.");
    const job = await res.json();
    if (job.status === "done") return job.result as T;
    if (job.status === "failed") throw new Error(job.error ?? "Something went wrong.");
    onStage(job.stage);
  }
}

// Remember a running job so a page refresh can pick it up again.
export const rememberJob = (key: string, id: string | null) => {
  try {
    if (id) localStorage.setItem(key, id);
    else localStorage.removeItem(key);
  } catch {
    // storage can be blocked: the search still works, it just can't resume
  }
};
export const savedJob = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
