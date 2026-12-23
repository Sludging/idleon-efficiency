"use client";

import {
    Box,
    Grid,
    Text,
    Heading,
    ResponsiveContext,
    TableHeader,
    TableCell,
    Table,
    TableBody,
    TableRow,
    CheckBox,
    ThemeContext,
} from "grommet"

import { Stamp, StampAutomaticProgression } from '../../../data/domain/world-1/stamps';
import { useState, useContext } from 'react';
import { getCoinsArray, nFormatter } from '../../../data/utility'
import CoinsDisplay from "../../../components/coinsDisplay";
import { Item } from "../../../data/domain/items";
import ItemSourcesDisplay from "../../../components/base/ItemSourceDisplay";
import TipDisplay, { TipDirection } from "../../../components/base/TipDisplay";
import IconImage from "../../../components/base/IconImage";
import TextAndLabel, { ComponentAndLabel } from "../../../components/base/TextAndLabel";
import { AtomCollider } from "../../../data/domain/world-3/construction/atomCollider";
import { Storage } from "../../../data/domain/storage";
import { CircleInformation, List, Grid as GridIcon } from "grommet-icons";
import { normalizeColor } from "grommet/utils";
import { useUserPreferencesStore } from "../../../lib/providers/userPreferencesStoreProvider";
import { useAppDataStore } from "../../../lib/providers/appDataStoreProvider";
import { useShallow } from "zustand/react/shallow";
import ShadowBox, { HoverBox } from "../../../components/base/ShadowBox";
import StampsTableView from "../../../components/world-1/stampTableView";
import { Capacity } from "../../../data/domain/capacity";
import { Compass } from "../../../data/domain/compass";
import { DoublerSummary } from "../../../components/base/DoublerStatus";
import useHydrated from "../../../lib/hooks/useHydrated";

function CarryCapacitySummary() {
    const { theData } = useAppDataStore(useShallow(
        (state) => ({ theData: state.data.getData() })
    ));

    const capacity = theData.get("capacity") as Capacity;

    return (
        <ShadowBox background="dark-1" pad="medium" margin={{ bottom: 'medium' }}>
            <Box gap="small">
                <Text size="small" weight="bold">Carry Capacity Leaders</Text>
                <Grid columns={{ count: 'fit', size: 'small' }} gap="medium">
                    {Object.entries(capacity.maxCapacityByType).map(([type, info]) => (
                        <Box key={type} direction="row" gap="small" align="center">
                            {
                                info.bag &&
                                <Box title={info.bag?.name == "bCraft" ? "Materials" : info.bag?.name}>
                                    <IconImage data={info.bag?.getImageData()} scale={0.7} key={info.bag?.name} />
                                </Box>
                            }
                            <Text size="xsmall">{info.player?.playerName ?? "N/A"}</Text>
                            <Text size="xsmall">({nFormatter(info.maxCapacity * info.inventorySlots)})</Text>
                        </Box>
                    ))}
                </Grid>
            </Box>
        </ShadowBox>
    );
}

function TipContent({ stamp, stampItem, storageAmount }: { stamp: Stamp, stampItem: Item | undefined, storageAmount: number }) {
        if (stamp.level == 0) {
            if (stampItem && stampItem.sources.sources && stampItem.sources.sources.length > 0) {
                return <Box>
                    <Text size="small">Bonus: {stamp.getBonusText()}</Text>
                    <ItemSourcesDisplay sources={stampItem.sources} />
                </Box>
            }
            else {
                return <Box>Unobtainable</Box>
            }
        }
        return (
            <Box gap="small" width={{ min: '500px' }}>
                <Box direction="row" gap="large">
                    <TextAndLabel labelColor="dark-1" textSize="small" label="Bonus" text={stamp.getBonusText()} />
                    <ComponentAndLabel labelColor="dark-1" label="Next level cost" component={<CoinsDisplay coinScale={0.8} coinMap={getCoinsArray(stamp.getGoldCost())} maxCoins={3} />} />
                </Box>
                {
                    Object.entries(stamp.maxCarryInfo).length == 1 &&
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableCell>Level</TableCell>
                                <TableCell>Total Cost</TableCell>
                                <TableCell></TableCell>
                                <TableCell>Discount</TableCell>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {
                                Object.entries(stamp.maxCarryInfo).map(([maxLevel, costInfo], _) => (
                                    <TableRow key={`${stamp.name}_${maxLevel}`}>
                                        <TableCell>{maxLevel}</TableCell>
                                        <TableCell>
                                            <Box direction="row" align="center">
                                                <Text color={stamp.maxCarryAmount > costInfo.costToLevel ? "" : "accent-1"} size={stamp.maxCarryAmount > costInfo.costToLevel ? "small" : ""} >{nFormatter(costInfo.costToLevel)}</Text>
                                                <IconImage data={(stamp.materialItem as Item).getImageData()} scale={0.7} />
                                            </Box>
                                        </TableCell>
                                        <TableCell><CoinsDisplay coinScale={0.8} coinMap={getCoinsArray(costInfo.goldCostToLevel)} maxCoins={3} /></TableCell>
                                        <TableCell>{`${costInfo.colliderDiscount}%`}</TableCell>
                                    </TableRow>
                                ))
                            }
                        </TableBody>
                    </Table>
                }
                {
                    Object.entries(stamp.maxCarryInfo).length > 1 &&
                    <Box>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableCell>Level</TableCell>
                                    <TableCell>Total Cost</TableCell>
                                    <TableCell></TableCell>
                                    <TableCell>Discount Req.</TableCell>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {
                                    Object.entries(stamp.maxCarryInfo).slice(0, -1).map(([maxLevel, costInfo], _) => (
                                        <TableRow key={`${stamp.name}_${maxLevel}`}>
                                            <TableCell>{maxLevel}</TableCell>
                                            <TableCell>{costInfo.costToLevel > 0 && <Box direction="row" align="center"><Text size="small">{nFormatter(costInfo.costToLevel)}{costInfo.currentDiscount ? " *" : ""}</Text><IconImage data={(stamp.materialItem as Item).getImageData()} scale={0.7} /></Box>}</TableCell>
                                            <TableCell><CoinsDisplay coinScale={0.8} coinMap={getCoinsArray(costInfo.goldCostToLevel)} maxCoins={3} /></TableCell>
                                            <TableCell>{`${costInfo.colliderDiscount}%`}</TableCell>
                                        </TableRow>
                                    ))
                                }
                                {stamp.shouldShowMaxCap() && <TableRow><TableCell>---</TableCell></TableRow>}
                                {stamp.shouldShowMaxCap() &&
                                    Object.entries(stamp.maxCarryInfo).slice(-1).map(([maxLevel, costInfo]) => (
                                        <TableRow key={`${stamp.name}_${maxLevel}`}>
                                            <TableCell>{maxLevel}**</TableCell>
                                            <TableCell direction="row" align="center"><Text size="xsmall">{nFormatter(costInfo.costToLevel)}</Text><IconImage data={(stamp.materialItem as Item).getImageData()} scale={0.7} /></TableCell>
                                            <TableCell><CoinsDisplay coinScale={0.8} coinMap={getCoinsArray(costInfo.goldCostToLevel)} maxCoins={3} /></TableCell>
                                            <TableCell>{costInfo.colliderDiscount}%</TableCell>
                                        </TableRow>
                                    ))
                                }
                            </TableBody>
                        </Table>
                        <Text size="xsmall">* Including current collider discount.</Text>
                        <Text size="xsmall">** Maximum possible level based on current carry capacity.</Text>
                    </Box>
                }
                {!["Equipment", "Misc"].includes((stamp.materialItem as Item).getArchType()) &&
                    <Box>
                        <hr style={{ width: "100%" }} />
                        <Box direction="row" gap="large">
                            {storageAmount > 0 && <ComponentAndLabel labelColor="dark-1" label="Storage amount"
                                component={
                                    <Box direction="row" align="center"><Text size="small">{nFormatter(storageAmount)}</Text><IconImage data={(stamp.materialItem as Item).getImageData()} scale={0.7} /></Box>
                                }
                            />
                            }
                            {stamp.maxCarryPlayer && <TextAndLabel labelColor="dark-1" label="Max Cap" textSize="small" text={`${stamp.maxCarryPlayer.playerName} (${nFormatter(stamp.maxCarryAmount)})`} />}
                        </Box>
                    </Box>
                }
            </Box>
        )
}

function StampDisplay({ stamp, index, highlight, storageAmount = 0 }: { stamp: Stamp, index: number, highlight: boolean, storageAmount?: number }) {
    const size = useContext(ResponsiveContext)
    const { theData } = useAppDataStore(useShallow(
        (state) => ({ theData: state.data.getData(), lastUpdated: state.lastUpdated })
    ));

    const allItems = theData.get("itemsData") as Item[];
    const stampItem = allItems.find(item => item.internalName == stamp.raw_name);
    const compass = theData.get("compass") as Compass;
    const isExalted = compass.exaltedStampNames.has(stamp.raw_name);
    const theme = useContext(ThemeContext);


    function highlightColor() {
        if (!highlight) {
            return;
        }
        switch (true) {
            case stamp.canUpgradeWithCoins: return normalizeColor("stamp-positive-2", theme);
            case stamp.canUpgradeWithMats: return normalizeColor("stamp-positive-1", theme);
            case stamp.cantCarry: return normalizeColor("stamp-negative-2", theme)
            case stamp.lowOnResources: return normalizeColor("stamp-negative-1", theme)
        }
    }

    return (
        <Box pad="small" border={{ color: 'grey-1' }} key={`stamp_${index}_${stamp.raw_name}`}
            style={{ backgroundColor: highlightColor() }}>
            <TipDisplay
                body={
                    <TipContent stamp={stamp} stampItem={stampItem} storageAmount={storageAmount} />
                }
                heading={`${stamp.name} (${stamp.level}/${stamp.maxLevel})`}
                direction={Number(/Stamp[ABC](\d+)/g.exec(stamp.raw_name)?.[1]) > 28 ? TipDirection.Up : TipDirection.Down}
                size="small"
                visibility={stamp.name == "Blank" || stamp.name == "FILLER" ? 'none' : undefined}
            >
                <Box direction="row" align="center" gap="xsmall" style={{
                    opacity: stamp.maxLevel > 0 ? 1 : 0.2,
                }}>
                    <Box flex={false} style={{ position: 'relative' }}>
                        <IconImage data={stamp.getImageData()} scale={0.4} />
                        {isExalted && <IconImage
                            data={Compass.getExaltedStampFrameImageData()}
                            scale={0.4}
                            style={{
                                position: 'absolute',
                                left: '-2px',
                                pointerEvents: 'none',
                                imageRendering: 'pixelated',
                            }}
                        />}
                    </Box>
                    <Text size="small">{stamp.level}</Text>
                </Box>
            </TipDisplay>
        </Box>
    );
}

function StampTab({ tab, index, highlight }: { tab: Stamp[], index: number, highlight: boolean }) {

    const { theData } = useAppDataStore(useShallow(
        (state) => ({ theData: state.data.getData(), lastUpdated: state.lastUpdated })
    ));
    const storage = theData.get("storage") as Storage;

    const tabLevel = tab.reduce((sum, stamp) => sum += stamp.level, 0);
    return (
        <Box pad="small">
            <Box margin={{ bottom: 'small' }}>
                <Text size="small">{tab[0].type.replace("Stamp", "")} ({tabLevel}) </Text>
            </Box>
            <Box fill>
                <Grid columns={{ count: 4, size: "auto" }} gap="none">
                    {
                        tab.filter(stamp => stamp.name != "FILLER").map((stamp: Stamp) => {
                            if (stamp != undefined) {
                                return (
                                    <HoverBox key={`tab_${index}_${stamp.raw_name}`}>
                                        <StampDisplay stamp={stamp} index={index} highlight={highlight} storageAmount={stamp.materialItem ? storage?.amountInStorage(stamp.materialItem.internalName) : 0} />
                                    </HoverBox>
                                )
                            }
                        })
                    }
                </Grid>
            </Box>
        </Box>
    )
}

function Stamps() {
    const hydrated = useHydrated();
    const theme = useContext(ThemeContext);
    const highlight = useUserPreferencesStore(state => state.global.highlightStamps);
    const setHighlight = useUserPreferencesStore(state => state.setHighlightStamps);
    const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
    const { theData } = useAppDataStore(useShallow(
        (state) => ({ theData: state.data.getData(), lastUpdated: state.lastUpdated })
    ));

    if (!hydrated || !theData.get("stamps") || !theData.get("stampAutomaticProgression") || !theData.get("collider") || !theData.get("compass") || !theData.get("capacity") || !theData.get("storage")) {
        return <>Loading Stamps data</>;
    }

    const stampData = theData.get("stamps") as Stamp[][];
    const progression = theData.get("stampAutomaticProgression") as StampAutomaticProgression;
    const collider = theData.get("collider") as AtomCollider;
    const compass = theData.get("compass") as Compass;

    const hydrogen = collider.atoms[0];
    const gildedCount = stampData[0][0].gildedCount
    const totalLevels = stampData.flatMap(tab => tab).reduce((sum, stamp) => sum += stamp.level, 0);
    const exaltedStampBonus = compass.getExaltedStampBonus();

    return (
        <Box>
            <Heading level="2" size="medium" style={{ fontWeight: 'normal' }}>Stamps</Heading>
            <Box direction="row" wrap gap="medium" align="start" margin={{ bottom: 'medium' }}>
                <TextAndLabel label="Total Levels" text={totalLevels.toString()} />
                {hydrogen && hydrogen.level > 0 && <TextAndLabel label="Atom Discount" text={`${stampData[0][0].atomDiscount}% (+${hydrogen.level * hydrogen.data.bonusPerLv}%/day)`} />}
                {stampData[0][0].gildedAvailable && <Box direction="row" gap="medium" pad={{ left: 'medium' }} border={{ side: 'left', color: 'grey-1' }}>
                    <TextAndLabel label="Gilded Stamps" text={`${gildedCount}`} textSize="large" />
                    <TextAndLabel
                        label="Daily gain chance"
                        text={`${progression.gildedStampGainChancePercent.toLocaleString(undefined, { maximumFractionDigits: 2 })}%`}
                        textSize="large"
                        tooltip={<Box gap="xsmall">
                            <Text size="small">Daily chance to gain one Gilded Stamp.</Text>
                            <Text size="small">A chance of 100% or more guarantees one Gilded Stamp, not multiple.</Text>
                        </Box>}
                    />
                </Box>}
                <Box gap="xxsmall" pad={{ left: 'medium' }} border={{ side: 'left', color: 'grey-1' }}>
                    <ComponentAndLabel
                        label="No Stamp Left Behind"
                        component={<TipDisplay heading="Levels / day" size="small" body={<Box gap="xxsmall">
                            <Text size="xsmall" style={{ opacity: progression.noStampLeftBehindSources.bundle > 0 ? 1 : 0.6 }}>No Meal Left Behind bundle: +{progression.noStampLeftBehindSources.bundle.toLocaleString()}</Text>
                            <Text size="xsmall" style={{ opacity: progression.noStampLeftBehindSources.eventShop > 0 ? 1 : 0.6 }}>Event Shop — Stamp Stack: +{progression.noStampLeftBehindSources.eventShop.toLocaleString()}</Text>
                            <Text size="xsmall" style={{ opacity: progression.noStampLeftBehindSources.summoning > 0 ? 1 : 0.6 }}>Summoning: +{progression.noStampLeftBehindSources.summoning.toLocaleString()}</Text>
                        </Box>}>
                            <Text size="large" tabIndex={0} style={{ textDecoration: "underline dotted", cursor: "help" }}>
                                {`${progression.noStampLeftBehindLevelsPerDay.toLocaleString()} ${progression.noStampLeftBehindLevelsPerDay === 1 ? 'level' : 'levels'} / day`}
                            </Text>
                        </TipDisplay>}
                    />
                    <Text size="xsmall" color="accent-2">To one randomly chosen owned stamp</Text>
                </Box>
                <DoublerSummary
                    label="Exalted Stamps"
                    owned={compass.stampDoublersOwned}
                    available={compass.stampDoublersAvailable}
                    image={Compass.getExaltedStampImageData()}
                    description={
                        <Text size="small">
                            Exalted Stamps gain +{nFormatter(exaltedStampBonus)}% bonus ({nFormatter(1 + exaltedStampBonus / 100, "MultiplierInfo")}x total).
                        </Text>
                    }
                />
            </Box>
            <Box direction="row" wrap gap="medium" margin={{ bottom: 'medium' }} justify="between" align="center">
                <Box direction="row" align="center" gap="xsmall">
                    <CheckBox
                        checked={highlight}
                        label="Highlight Stamps"
                        onChange={(event) => setHighlight(event.target.checked)}
                    />
                    <TipDisplay
                        heading="Highlight Stamps"
                        body={
                            <Box gap="xsmall">
                                <Text size="small">Enable this check to highlight stamps based on certain conditions:</Text>
                                <Text><span style={{ color: normalizeColor("stamp-positive-1", theme) }}>⬤</span> Can be upgraded with materials.</Text>
                                <Text><span style={{ color: normalizeColor("stamp-positive-2", theme) }}>⬤</span> Can be upgraded with coins.</Text>
                                <Text><span style={{ color: normalizeColor("stamp-negative-1", theme) }}>⬤</span> Missing materials or money.</Text>
                                <Text><span style={{ color: normalizeColor("stamp-negative-2", theme) }}>⬤</span> Not enough carry cap.</Text>
                            </Box>
                        }
                    >
                        <CircleInformation color='accent-3' size="16px" />
                    </TipDisplay>
                </Box>
                <Box direction="row" align="center" gap="small">
                    <Text size="small">View:</Text>
                    <Box direction="row" align="center" background="dark-2" round="small" pad="xsmall" gap="xsmall">
                        <Box
                            aria-label="Grid view"
                            pad="xsmall"
                            round="xsmall"
                            background={viewMode === 'grid' ? 'brand' : 'transparent'}
                            onClick={() => setViewMode('grid')}
                            style={{ cursor: 'pointer' }}
                        >
                            <GridIcon size="small" />
                        </Box>
                        <Box
                            pad="xsmall"
                            aria-label="Table view"
                            round="xsmall"
                            background={viewMode === 'table' ? 'brand' : 'transparent'}
                            onClick={() => setViewMode('table')}
                            style={{ cursor: 'pointer' }}
                        >
                            <List size="small" />
                        </Box>
                    </Box>
                </Box>
            </Box>
            <CarryCapacitySummary />
            {viewMode === 'grid' ? (
                <ShadowBox flex={false} background="dark-1" pad="small">
                    <Grid columns={{ size: '300px' }} gap="none">
                        {
                            stampData && stampData.map((tab, index) => {
                                return (<StampTab key={`tab_${index}`} tab={tab} index={index} highlight={highlight} />)
                            })
                        }
                    </Grid>
                </ShadowBox>
            ) : (
                <StampsTableView stamps={stampData.flat()} />
            )}
        </Box>
    );
}

export default Stamps;