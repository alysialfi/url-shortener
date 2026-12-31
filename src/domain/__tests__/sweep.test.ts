import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InMemoryLinkStore } from "../../storage/inMemoryLinkStore.js";
import type { LinkStore } from "../linkStore.js";
import { startSweeps } from "../sweep.js";

const START = new Date("2027-01-01T09:00:00.000Z");

function linkExpiringAfter(code: string, milliseconds: number) {
    const expiresAt = new Date(START.getTime() + milliseconds);
    return { code, longUrl: "https://example.com/", createdAt: START, expiresAt, clickCount: 0, lastAccessedAt: null };
}

function setup() {
    const store: LinkStore = new InMemoryLinkStore();
    const onFinished = vi.fn<(deletedCount: number) => void>();
    const onFailed = vi.fn<(error: unknown) => void>();
    startSweeps({ store, now: () => new Date(), onFinished, onFailed });
    return { store, onFinished, onFailed };
}

describe("sweep", () => {
    // Fake timers move the clock instantly, so no test waits for real time.
    beforeEach(() => {
        vi.useFakeTimers({ now: START });
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it("[FR-14] runs every 60 seconds, and not before", async () => {
        const { onFinished } = setup();

        await vi.advanceTimersByTimeAsync(59_999);
        expect(onFinished).toHaveBeenCalledTimes(0);

        await vi.advanceTimersByTimeAsync(1);
        expect(onFinished).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(60_000);
        expect(onFinished).toHaveBeenCalledTimes(2);
    });

    it("[FR-14] deletes every expired link and no active link", async () => {
        const { store, onFinished } = setup();
        await store.insertIfAbsent(linkExpiringAfter("before2", 59_999));
        await store.insertIfAbsent(linkExpiringAfter("exactly", 60_000));
        await store.insertIfAbsent(linkExpiringAfter("active2", 60_001));

        await vi.advanceTimersByTimeAsync(60_000);

        expect(onFinished).toHaveBeenCalledWith(2);
        expect(await store.find("before2")).toBeNull();
        expect(await store.find("exactly")).toBeNull();
        expect(await store.find("active2")).not.toBeNull();
    });

    it("[FR-14] reports a failed sweep and still runs the next one", async () => {
        const { store, onFinished, onFailed } = setup();
        const error = new Error("storage is down");
        vi.spyOn(store, "deleteExpired").mockRejectedValueOnce(error);

        await vi.advanceTimersByTimeAsync(60_000);
        expect(onFailed).toHaveBeenCalledExactlyOnceWith(error);
        expect(onFinished).toHaveBeenCalledTimes(0);

        await vi.advanceTimersByTimeAsync(60_000);
        expect(onFinished).toHaveBeenCalledTimes(1);
    });

    it("[FR-14] starts the next sweep on time even if the last one is still running", async () => {
        const { store } = setup();
        const deleteExpired = vi.spyOn(store, "deleteExpired").mockReturnValue(Promise.withResolvers<number>().promise);

        await vi.advanceTimersByTimeAsync(120_000);

        expect(deleteExpired).toHaveBeenCalledTimes(2);
    });
});
