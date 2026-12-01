import { createStore } from 'zustand/vanilla'
import { IdleonData, updateIdleonData } from '../../data/domain/idleonData'
import { Cloudsave } from '../../data/domain/cloudsave'
import { getSubDomain, isSubDomain } from '../../data/utility'
import { getActiveFirebaseApp, updateAccountLabel } from '../../data/firebase/accounts'
import { FirestoreData } from '../../data/firebase/data'
import { fetcher } from '@profile-source'
import { normalizeCompanionStates } from '../../data/domain/companions/companionState';
import type { CompanionState } from '../../data/domain/companions/companionState';
import { sendEvent } from '../gtag'

export enum AppStatus {
    Init,
    InvalidProfile,
    Ready
}

export enum DataStatus {
    Init,
    Loading,
    LiveData,
    NoData,
    StaticData,
    MissingData,
}

export type AppDataState = {
    initialized: boolean

    data: IdleonData,
    status: AppStatus,
    dataStatus: DataStatus,
    profile: string

    // Trying this as means to force re-render
    lastUpdated: Date

    // This shouldn't be used by anything but I need it in the state .. I think
    firestore: FirestoreData | undefined
}

export type AppDataActions = {
    handleLiveData: (userUid: string, cloudsave: Cloudsave, charNames: string[], serverVars: Record<string, any>, companions: CompanionState[]) => void,
    initialize: (userUid: string) => void,
    setDataStatus: (dataStatus: DataStatus) => void,
}

export type AppDataStore = AppDataState & AppDataActions

export const initAppDataStore = (initData: Map<string, any>): AppDataState => {
    const idleonData = new IdleonData(initData, new Date());
    idleonData.initialized = true;

    return {
        initialized: false,

        data: idleonData,
        status: AppStatus.Init,
        dataStatus: DataStatus.Init,
        profile: "",

        lastUpdated: new Date(),

        firestore: undefined
    }
}

// Maybe this needs to be controlled somewhere else? for now it's here.
const handleStaticData = async (profile: string, currentData: IdleonData, data: { data: Map<string, any>, charNames: string[] }) => {
    const cloudsave = Cloudsave.fromJSON(data.data)
    // Fetch companion and servervar data from cloudsave if available.
    let companions: CompanionState[] = [];
    let serverVars: Record<string, any> = {}
    if (cloudsave.fields.has("companions")) {
        companions = normalizeCompanionStates(cloudsave.get("companions"));
    }
    if (cloudsave.fields.has("servervars")) {
        serverVars = cloudsave.get("servervars") as Record<string, any>;
    }
    const idleonData = await updateIdleonData(currentData.getData(), cloudsave, data.charNames, companions, serverVars, true);
    sendEvent({
        action: "handle_static",
        category: "engagement",
        label: profile,
        value: 1,
    });

    return idleonData;
};

const handleLiveData = async (userUid: string, currentData: IdleonData, cloudsave: Cloudsave, charNames: string[], serverVars: Record<string, any>, companions: CompanionState[]) => {
    const idleonData = await updateIdleonData(currentData.getData(), cloudsave, charNames, companions, serverVars, true);
    sendEvent({
        action: "handle_snapshot",
        category: "engagement",
        label: userUid,
        value: 1,
    });

    return idleonData;
};

export const defaultInitState: AppDataState = {
    initialized: false,

    data: new IdleonData(new Map(), new Date()),
    status: AppStatus.Init,
    dataStatus: DataStatus.Init,
    profile: "",

    lastUpdated: new Date(),

    firestore: undefined
}

export const createAppDataStore = (
    initState: AppDataState = defaultInitState,
) => {
    return createStore<AppDataStore>()((set, get) => ({
        ...initState,
        initialize: async (userUid?: string) => {
            set((_) => ({ initialized: true }));

            const subDomain = isSubDomain();
            const app = getActiveFirebaseApp();
            // Regular usage, and firestore hasn't been initialised yet.
            if (!subDomain && userUid) {
                const fireStore = new FirestoreData(userUid, app, get().handleLiveData)
                fireStore.fetchData().then(() => {
                    set((_) => ({ firestore: fireStore }));
                })
                .catch(() => {
                    set((_) => ({
                        dataStatus: DataStatus.MissingData,
                    }))
                })
            }
            // Domain has been provided, it's valid and the profile data hasn't been parsed yet.
            // TODO: Handling of domain change, maybe?
            else if (subDomain) {
                const currentDomain = getSubDomain();
                const value = await fetcher(currentDomain)
                const { data, charNames, domain } = value;
                // If there's no data, it's an invalid profile
                if (!data || data.size == 0) {
                    set((_) => ({ status: AppStatus.InvalidProfile, dataStatus: DataStatus.MissingData }));
                }
                else { // Else, we have data we need to parse.
                    set((_) => ({ dataStatus: DataStatus.Loading }));
                    const newData = await handleStaticData(domain, get().data, { data: data, charNames: charNames as string[] });
                    set((_) => ({ dataStatus: DataStatus.StaticData, data: newData, profile: domain, status: AppStatus.Ready }));
                }
            }
            // No domain and no logged in user, we have no data.
            if (!subDomain && !userUid) {
                set((_) => ({ dataStatus: DataStatus.NoData }));
            }
            // No domain, there's a valid user but we have no actual data. Probably wrong account?
            // Do this somewhere else?
            // if (!subDomain && userUid && dataStatus == DataStatus.NoData) {
            //     setDataStatus(DataStatus.MissingData);
            // };
        },
        handleLiveData: async (userUid: string, cloudsave: Cloudsave, charNames: string[], serverVars: Record<string, any>, companions: CompanionState[]) => {
            set((_) => ({ dataStatus: DataStatus.Loading }));
            if (charNames.length > 0 && charNames[0]) {
                updateAccountLabel(userUid, charNames[0]);
            }
            const newData = await handleLiveData(userUid, get().data, cloudsave, charNames, serverVars, companions);
            set((_) => ({ dataStatus: DataStatus.LiveData, data: newData, status: AppStatus.Ready, lastUpdated: new Date() }));
        },
        setDataStatus: (dataStatus: DataStatus) => {
            set((_) => ({ dataStatus: dataStatus }));
        },
    }))
}
