import type { AccountSnapshot } from "../idleonData";

/**
 * Caches a pure page view per AccountSnapshot without mutating it.
 * Entries are garbage-collected when the snapshot is replaced.
 */
export const createLazyView = <T>(
    compute: (snapshot: AccountSnapshot) => T,
): ((snapshot: AccountSnapshot) => T) => {
    const cache = new WeakMap<AccountSnapshot, T>();

    return (snapshot: AccountSnapshot): T => {
        if (cache.has(snapshot)) {
            return cache.get(snapshot)!;
        }

        const result = compute(snapshot);
        cache.set(snapshot, result);
        return result;
    };
};
