/** Microseconds from a clock that only moves forward, so a change to the system time cannot distort a duration. */
export function systemMonotonicMicros(): number {
    return Number(process.hrtime.bigint() / 1_000n);
}
