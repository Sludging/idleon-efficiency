"use client"

import { Box, Text } from "grommet";
import { nFormatter } from "../../../data/utility";
import IconImage from "../../base/IconImage";
import { ImageData } from "../../../data/domain/imageData";

interface ResourceDisplayProps {
    cost: number;
    canAfford?: boolean;
    resourceImageData: ImageData;
    resourceImageScale?: number;
    textSize?: string;
    /** @deprecated Exact-count tooltips were removed; kept optional for legacy callers. */
    showTooltip?: boolean;
    /** @deprecated Exact-count tooltips were removed; kept optional for legacy callers. */
    tooltipHeading?: string;
}

export function ResourceDisplay({
    cost,
    canAfford,
    resourceImageData,
    resourceImageScale = 0.7,
    textSize = "xsmall",
}: ResourceDisplayProps) {
    const amount = (
        <Text size={textSize} color={canAfford ? "green-1" : undefined}>
            {nFormatter(cost)}
        </Text>
    );

    return (
        <Box direction="row" gap="small" align="end">
            <IconImage data={resourceImageData} scale={resourceImageScale} />
            <Box justify="center">{amount}</Box>
        </Box>
    );
}
