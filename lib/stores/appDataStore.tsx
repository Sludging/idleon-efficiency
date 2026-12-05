import * as Sentry from "@sentry/nextjs";
import { createStore } from 'zustand/vanilla'
import { AccountSnapshot, BuildSnapshotInputs, IdleonData, buildEmptySnapshot, buildSnapshot } from '../../data/domain/idleonData'
import { Cloudsave } from '../../data/domain/cloudsave'
import { getSharedStaticRepositories } from '../../data/domain/repositories'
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
    Error,
}

type StoredBuildInputs = {
    cloudsave: Cloudsave;
    charNames: string[];
    serverVars: Record<string, any>;
    companions: CompanionState[];
    isStatic: boolean;
    targetStatus: DataStatus.LiveData | DataStatus.StaticData;
    profile?: string;
}

export type SnapshotBuilder = (
    data: Cloudsave,
    inputs: BuildSnapshotInputs,
    repositories?: ReturnType<typeof getSharedStaticRepositories>,
) => AccountSnapshot;

export type AppDataState = {
    initialized: boolean

    data: AccountSnapshot,
    status: AppStatus,
    dataStatus: DataStatus,
    profile: string
    errorMessage: string | undefined

    // Preserved for legacy selectors that subscribe to snapshot refreshes.
    lastUpdated: Date

    // Retained on state so the active Firestore subscription stays referenced.
    firestore: FirestoreData | undefined
}

export type AppDataActions = {
    handleLiveData: (userUid: string, cloudsave: Cloudsave, charNames: string[], serverVars: Record<string, any>, companions: CompanionState[]) => void,
    initialize: (userUid: string) => void,
    setDataStatus: (dataStatus: DataStatus) => void,
    rebuildSnapshot: () => void,
}

export type AppDataStore = AppDataState & AppDataActions

export const initAppDataStore = (
    initialSnapshot: AccountSnapshot = buildEmptySnapshot(getSharedStaticRepositories()),
): AppDataState => {
    initialSnapshot.initialized = true;

    return {
        initialized: false,

        data: initialSnapshot,
        status: AppStatus.Init,
        dataStatus: DataStatus.Init,
        profile: "",
        errorMessage: undefined,

        lastUpdated: new Date(),

        firestore: undefined
    }
}

export const defaultInitState: AppDataState = {
    initialized: false,

    data: new IdleonData(new Map(), new Date()),
    status: AppStatus.Init,
    dataStatus: DataStatus.Init,
    profile: "",
    errorMessage: undefined,

    lastUpdated: new Date(),

    firestore: undefined
}

export const createAppDataStore = (
    initState: AppDataState = defaultInitState,
    buildSnapshotFn: SnapshotBuilder = buildSnapshot,
) => {
    let lastBuildInputs: StoredBuildInputs | undefined = undefined;

    return createStore<AppDataStore>()((set, get) => {
        const commitSnapshotBuild = (
            inputs: StoredBuildInputs,
            onSuccess?: () => void,
        ): AccountSnapshot | undefined => {
            const previousStatus = get().dataStatus;
            const hasLoadedSnapshot =
                previousStatus === DataStatus.LiveData || previousStatus === DataStatus.StaticData;

            set(() => ({ dataStatus: DataStatus.Loading }));
            let snapshot: AccountSnapshot;
            try {
                snapshot = buildSnapshotFn(
                    inputs.cloudsave,
                    {
                        charNames: inputs.charNames,
                        companions: inputs.companions,
                        serverVars: inputs.serverVars,
                        isStatic: inputs.isStatic,
                        failOnStepError: process.env.NODE_ENV !== "production",
                        onStepError: (stepKey, error) => {
                            Sentry.captureException(error, {
                                tags: { pipelineStep: stepKey },
                            });
                        },
                    },
                    getSharedStaticRepositories(),
                );
            }
            catch (error) {
                Sentry.captureException(error, {
                    tags: { pipelinePhase: "buildSnapshot" },
                });
                console.error("Failed to build account snapshot", error);
                const message = error instanceof Error
                    ? error.message
                    : "Failed to build account data.";
                if (hasLoadedSnapshot) {
                    set(() => ({
                        dataStatus: previousStatus,
                        errorMessage: `Update failed: ${message}`,
                    }));
                }
                else {
                    set(() => ({
                        dataStatus: DataStatus.Error,
                        errorMessage: message,
                    }));
                }
                return undefined;
            }

            lastBuildInputs = inputs;
            set((state) => ({
                dataStatus: inputs.targetStatus,
                data: snapshot,
                profile: inputs.profile ?? state.profile,
                status: AppStatus.Ready,
                lastUpdated: new Date(),
                errorMessage: undefined,
            }));
            onSuccess?.();
            return snapshot;
        };

        return {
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
                        const cloudsave = Cloudsave.fromJSON(data);
                        let companions: CompanionState[] = [];
                        let serverVars: Record<string, any> = {};
                        if (cloudsave.fields.has("companions")) {
                            companions = normalizeCompanionStates(cloudsave.get("companions"));
                        }
                        if (cloudsave.fields.has("servervars")) {
                            serverVars = cloudsave.get("servervars") as Record<string, any>;
                        }
                        commitSnapshotBuild(
                            {
                                cloudsave,
                                charNames: charNames as string[],
                                serverVars,
                                companions,
                                isStatic: true,
                                targetStatus: DataStatus.StaticData,
                                profile: domain,
                            },
                            () => {
                                sendEvent({
                                    action: "handle_static",
                                    category: "engagement",
                                    label: domain,
                                    value: 1,
                                });
                            },
                        );
                    }
                }
                // No domain and no logged in user, we have no data.
                if (!subDomain && !userUid) {
                    set((_) => ({ dataStatus: DataStatus.NoData }));
                }
            },
            handleLiveData: (userUid: string, cloudsave: Cloudsave, charNames: string[], serverVars: Record<string, any>, companions: CompanionState[]) => {
                if (charNames.length > 0 && charNames[0]) {
                    updateAccountLabel(userUid, charNames[0]);
                }
                commitSnapshotBuild(
                    {
                        cloudsave,
                        charNames,
                        serverVars,
                        companions,
                        isStatic: true,
                        targetStatus: DataStatus.LiveData,
                    },
                    () => {
                        sendEvent({
                            action: "handle_snapshot",
                            category: "engagement",
                            label: userUid,
                            value: 1,
                        });
                    },
                );
            },
            rebuildSnapshot: () => {
                if (!lastBuildInputs) {
                    return;
                }
                commitSnapshotBuild(lastBuildInputs);
            },
            setDataStatus: (dataStatus: DataStatus) => {
                set((_) => ({ dataStatus: dataStatus }));
            },
        };
    })
}
