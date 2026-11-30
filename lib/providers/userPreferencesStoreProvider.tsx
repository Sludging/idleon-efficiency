'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useStore, type StoreApi } from 'zustand';
import { isSubDomain } from '../../data/utility';
import {
    createUserPreferencesStore,
    type UserPreferencesStore,
} from '../stores/userPreferencesStore';
import { useAuthStore } from './authStoreProvider';

export const UserPreferencesStoreContext = createContext<StoreApi<UserPreferencesStore> | null>(null);

export interface UserPreferencesStoreProviderProps {
    children: ReactNode;
}

export const UserPreferencesStoreProvider = ({
    children,
}: UserPreferencesStoreProviderProps) => {
    const [store] = useState(() => createUserPreferencesStore());
    const userUid = useAuthStore(state => state.user?.uid ?? null);
    const activeScope = !isSubDomain() ? userUid : null;

    useEffect(() => {
        void Promise.resolve(store.persist.rehydrate()).then(() => {
            store.getState().setHydrated(true);
            store.getState().migrateLegacyForAccount(activeScope);
        });
    }, [store, activeScope]);

    return (
        <UserPreferencesStoreContext.Provider value={store}>
            {children}
        </UserPreferencesStoreContext.Provider>
    );
};

export const useUserPreferencesStore = <T,>(
    selector: (store: UserPreferencesStore) => T,
): T => {
    const context = useContext(UserPreferencesStoreContext);
    if (!context) {
        throw new Error('useUserPreferencesStore must be used within UserPreferencesStoreProvider');
    }
    return useStore(context, selector);
};

/**
 * Returns the persistent account preference scope (`user.uid`) for signed-in sessions,
 * or `null` for public profile subdomains and signed-out sessions (ephemeral defaults only).
 */
export const useActiveAccountScope = (): string | null => {
    const userUid = useAuthStore(state => state.user?.uid ?? null);
    if (typeof window !== 'undefined' && isSubDomain()) {
        return null;
    }
    return userUid;
};
