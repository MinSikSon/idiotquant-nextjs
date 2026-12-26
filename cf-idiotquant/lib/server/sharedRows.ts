const sharedCache = () => (globalThis.caches as (CacheStorage & { default?: Cache }) | undefined)?.default;

export async function sharedRows<T>(name: string, seconds: number, load: () => Promise<T[]>): Promise<T[]> {
    const cache = sharedCache(), key = `https://shared-rows.internal/${name}`;
    const kept = await cache?.match(key).catch(() => undefined);
    if (kept) return await kept.json() as T[];
    const rows = await load();
    if (rows.length) await cache?.put(key, Response.json(rows, { headers: { "Cache-Control": `max-age=${seconds}` } })).catch(() => undefined);
    return rows;
}
