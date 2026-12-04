'use client'

import { type ReactNode, createContext, useState, useContext } from 'react'
import { type StoreApi, useStore } from 'zustand'

import { AppDataStore, DataStatus, createAppDataStore, initAppDataStore } from '../stores/appDataStore'
import { useAuthStore } from './authStoreProvider'
import { buildEmptySnapshot } from '../../data/domain/idleonData'
import { getSharedStaticRepositories } from '../../data/domain/repositories'
import { AuthStatus } from '../../data/firebase/authContext'
import { isSubDomain } from '../../data/utility'
import { useShallow } from 'zustand/react/shallow'

export const AppDataStoreContext = createContext<StoreApi<AppDataStore> | null>(
  null,
)

export interface AppDataStoreProviderProps {
  children: ReactNode
}

export const AppDataStoreProvider = ({
  children,
}: AppDataStoreProviderProps) => {
  const [store] = useState(() => {
    const emptySnapshot = buildEmptySnapshot(getSharedStaticRepositories());
    return createAppDataStore(initAppDataStore(emptySnapshot));
  })

  return (
    <AppDataStoreContext.Provider value={store}>
      {children}
    </AppDataStoreContext.Provider>
  )
}

export const useAppDataStore = <T,>(
  selector: (store: AppDataStore) => T,
): T => {
  const appDataStoreContext = useContext(AppDataStoreContext)
  const { user, authStatus, errorCode } = useAuthStore(
    useShallow((state) => ({ user: state.user, authStatus: state.authStatus, errorCode: state.errorCode })),
  )

  if (!appDataStoreContext) {
    throw new Error(`useAppDataStore must be use within AppDataStoreProvider`)
  }

  const subDomain = isSubDomain();
  // Probably a better way to handle this.
  const currentState = appDataStoreContext.getState()
  if (!currentState.initialized && (user || subDomain)) {
    currentState.initialize(user?.uid ?? "");
  }

  if (authStatus == AuthStatus.NoUser && !subDomain && !errorCode) {
    currentState.dataStatus = DataStatus.NoData;
  }

    return useStore(appDataStoreContext, selector)
}
