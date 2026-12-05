import { useContext } from "react";
import { Box, ResponsiveContext, Text } from "grommet";
import type { Alchemy } from "../../../data/domain/world-2/alchemy/alchemy";
import type { Sigils } from "../../../data/domain/world-2/alchemy/sigils";
import type { Tesseract } from "../../../data/domain/tesseract";
import { commaNotation, notateNumber } from "../../../data/utility";
import BreakdownDisplay from "../../base/BreakdownDisplay";
import IconImage from "../../base/IconImage";

export default function AlchemySummary({ alchemy, tesseract, sigils }: { alchemy: Alchemy; tesseract: Tesseract; sigils: Sigils }) {
    const small = useContext(ResponsiveContext) === "small";

    return <Box direction={small ? "column" : "row"} gap="medium" pad={{ vertical: "small" }}>
        <Box gap="small" pad={small ? undefined : { right: "medium" }}>
            <Box direction="row" align="center" gap="xsmall">
                <IconImage data={tesseract.getPrismaBubbleImageData()} scale={0.8} />
                <Text size="small">Prisma</Text>
            </Box>
            <Box direction="row" gap="medium" wrap align="baseline">
                <Box gap="xxsmall"><Text size="xxlarge" weight="normal">{commaNotation(alchemy.prismaFragments)}</Text><Text size="xsmall" color="accent-2">Fragments</Text></Box>
                <Box gap="xxsmall">
                    <BreakdownDisplay
                        breakdown={alchemy.prismaticMultiplierBreakdown}
                        trigger={
                            <Text size="large" style={{ textDecoration: "underline dotted", textUnderlineOffset: "4px" }}>
                                {`${notateNumber(alchemy.prismaticMultiplier, "Smaller")}x`}
                            </Text>
                        }
                    />
                    <Text size="xsmall" color="accent-2">Prismatic multiplier</Text>
                </Box>
            </Box>
        </Box>
        <Box gap="small" pad={small ? undefined : { horizontal: "medium" }} border={small ? undefined : { side: "left", color: "grey-1" }}>
            <Box direction="row" align="center" gap="xsmall">
                <IconImage data={alchemy.vials[0].getBackgroundImageData()} scale={0.26} />
                <Text size="small">Vials</Text>
            </Box>
            <Box gap="xxsmall">
                <BreakdownDisplay
                    breakdown={alchemy.vialBonusMultiplierBreakdown}
                    trigger={
                        <Text size="xxlarge" style={{ textDecoration: "underline dotted", textUnderlineOffset: "4px" }}>
                            {`${notateNumber(alchemy.vialBonusMultiplier, "Smaller")}x`}
                        </Text>
                    }
                />
                <Text size="xsmall" color="accent-2">Overall vial multiplier</Text>
            </Box>
        </Box>
        <Box gap="small" pad={small ? undefined : { left: "medium" }} border={small ? undefined : { side: "left", color: "grey-1" }}>
            <Box direction="row" align="center" gap="xsmall">
                <IconImage data={sigils.sigils[0].getImageData()} scale={0.85} />
                <Text size="small">Sigils</Text>
            </Box>
            <Box gap="xxsmall"><Text size="xxlarge" weight="normal">{commaNotation(alchemy.sigilSyrup)}</Text><Text size="xsmall" color="accent-2">Sigil Syrup</Text></Box>
        </Box>
    </Box>;
}
