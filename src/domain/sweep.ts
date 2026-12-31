import type { LinkStore } from "./linkStore.js";

const SWEEP_INTERVAL_MS = 60_000;

export type SweepDependencies = {
    store: LinkStore;
    now: () => Date;
    onFinished: (deletedCount: number) => void;
    onFailed: (error: unknown) => void;
};

/** Only frees space. Expired links already return 404, because every read checks expiry. */
export function startSweeps(dependencies: SweepDependencies): void {
    setInterval(() => void sweep(dependencies), SWEEP_INTERVAL_MS);
}

/** Never throws, so a failed sweep cannot stop the service or the next sweep. */
async function sweep({ store, now, onFinished, onFailed }: SweepDependencies): Promise<void> {
    try {
        onFinished(await store.deleteExpired(now()));
    } catch (error) {
        onFailed(error);
    }
}
