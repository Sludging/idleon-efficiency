"use client"

import { useContext } from "react";
import { Box, Notification, Text, ThemeContext, ThemeType } from "grommet";
import TextAndLabel from "../base/TextAndLabel";
import { ArrowsClockwiseIcon } from "@phosphor-icons/react/dist/csr/ArrowsClockwise";
import { normalizeColor } from "grommet/utils";
import { DataStatus } from "../../lib/stores/appDataStore";
import { useAppDataStore } from "../../lib/providers/appDataStoreProvider";
import { useShallow } from 'zustand/react/shallow'

export const DataStatusDisplay = () => {
    const theme = useContext<ThemeType>(ThemeContext);

    const { dataStatus, lastUpdated, failedSteps, errorMessage } = useAppDataStore(
        useShallow((state) => ({
            dataStatus: state.dataStatus,
            lastUpdated: state.data.getLastUpdated() as string,
            failedSteps: state.data.failedSteps,
            errorMessage: state.errorMessage,
        }))
    )

    if ([DataStatus.Init, DataStatus.Loading].includes(dataStatus)) {
        return (
            <Box align="center" justify='center' animation={'rotateRight'}><ArrowsClockwiseIcon color={normalizeColor("green-2", theme)} size={24} /></Box>
        )
    }
    if ([DataStatus.LiveData, DataStatus.StaticData].includes(dataStatus)) {
        const warningMessage = errorMessage
            ?? (failedSteps.length > 0
                ? `Some calculations failed to update (${failedSteps.join(", ")}).`
                : undefined);

        return (
            <Box direction="row" gap="small" align="center">
                {warningMessage && (
                    <>
                        <Notification
                            toast
                            title="Partial data"
                            message={warningMessage}
                            status="warning"
                        />
                        <Text size="xsmall" color="status-warning">
                            {errorMessage ? "Update failed" : `Partial data (${failedSteps.length})`}
                        </Text>
                    </>
                )}
                <TextAndLabel textColor='accent-3' textSize='xsmall' labelSize='xsmall' label='Last Updated' text={lastUpdated} />
            </Box>
        )
    }

    if ([DataStatus.Error].includes(dataStatus)) {
        return (
            <Box align="center" justify="center">
                <Notification
                    toast
                    title="Data error"
                    message={errorMessage ?? "Failed to load account data."}
                    status="critical"
                />
                <Text size="small" color="accent-1">Failed to load account data.</Text>
            </Box>
        )
    }

    if ([DataStatus.MissingData].includes(dataStatus)) {
        return (
            <Box align="center" justify="center">
                <Notification
                        toast
                        title="No data"
                        message="No data available for this account, did you use the wrong account?"
                        status="critical"
                    />
                <Text size="small" color="accent-1">No data available for this account. Sign out and try again.</Text>
            </Box>
        )
    }

    return null;
}