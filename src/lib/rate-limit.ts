// In-memory rate limiter with automatic garbage collection for long-running VPS deployments.

interface RateRecord {
    count: number;
    lastReset: number;
}

const rateLimitCache = new Map<string, RateRecord>();
let lastCleanup = Date.now();
const CLEANUP_INTERVAL = 5 * 60 * 1000; // Run pruning every 5 minutes

function pruneStaleEntries(windowMs: number) {
    const now = Date.now();
    if (now - lastCleanup < CLEANUP_INTERVAL && rateLimitCache.size < 5000) {
        return;
    }
    lastCleanup = now;

    for (const [key, record] of rateLimitCache.entries()) {
        if (now - record.lastReset > windowMs * 2) {
            rateLimitCache.delete(key);
        }
    }
}

export const rateLimit = (
    identifier: string,
    limit: number = 5,
    windowMs: number = 60000 // default 1 minute
) => {
    pruneStaleEntries(windowMs);

    const now = Date.now();
    const record = rateLimitCache.get(identifier);

    if (!record) {
        rateLimitCache.set(identifier, { count: 1, lastReset: now });
        return { success: true, remaining: limit - 1 };
    }

    // If window has passed, reset
    if (now - record.lastReset > windowMs) {
        record.count = 1;
        record.lastReset = now;
        rateLimitCache.set(identifier, record);
        return { success: true, remaining: limit - 1 };
    }

    // If within window, increment
    record.count += 1;
    rateLimitCache.set(identifier, record);

    if (record.count > limit) {
        return { success: false, remaining: 0, resetIn: windowMs - (now - record.lastReset) };
    }

    return { success: true, remaining: limit - record.count };
};

export const resetRateLimit = (identifier: string) => {
    rateLimitCache.delete(identifier);
};
