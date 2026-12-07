import type { AccountSnapshot } from "../idleonData";
import { getSharedStaticRepositories, type StaticRepositories } from "../repositories";

export type LazyView<T> = (
    snapshot: AccountSnapshot,
    repositories?: StaticRepositories,
) => T;

/**
 * Caches a pure page view per AccountSnapshot without mutating the snapshot.
 * Entries are garbage-collected automatically when the snapshot is replaced.
 */
export const createLazyView = <T>(
    compute: (snapshot: AccountSnapshot, repositories: StaticRepositories) => T,
): LazyView<T> => {
    const cache = new WeakMap<AccountSnapshot, T>();

    return (
        snapshot: AccountSnapshot,
        repositories: StaticRepositories = getSharedStaticRepositories(),
    ): T => {
        if (cache.has(snapshot)) {
            return cache.get(snapshot)!;
        }

        const result = compute(snapshot, repositories);
        cache.set(snapshot, result);
        return result;
    };
};
