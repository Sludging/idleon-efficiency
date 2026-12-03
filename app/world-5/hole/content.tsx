"use client";

import { useState } from "react";
import { Box, CheckBox, Grid, Heading, Text, TextInput } from "grommet";
import { CircleInformation } from "grommet-icons";
import { useShallow } from "zustand/react/shallow";
import ContentTabs from "../../../components/base/ContentTabs";
import BreakdownDisplay from "../../../components/base/BreakdownDisplay";
import IconImage from "../../../components/base/IconImage";
import LeftNavButton from "../../../components/base/LeftNavButton";
import ShadowBox from "../../../components/base/ShadowBox";
import SmallButton from "../../../components/base/SmallButton";
import TextAndLabel, { ComponentAndLabel } from "../../../components/base/TextAndLabel";
import TipDisplay from "../../../components/base/TipDisplay";
import Majik from "../../../components/world-5/hole/majik";
import ResourceCharactersTooltip from "../../../components/world-5/hole/ResourceCharactersTooltip";
import Schematics from "../../../components/world-5/hole/schematics";
import Measurements from "../../../components/world-5/hole/measurements";
import { usePreservedScroll } from "../../../components/world-5/hole/upgradeInspection";
import Part4CavernDetails from "../../../components/world-5/hole/part4Caverns";
import { Benefit, CavernMetricStrip, CavernStudySummary } from "../../../components/world-5/hole/cavernLayout";
import type { CavernMetric } from "../../../components/world-5/hole/cavernLayout";
import { useAppDataStore } from "../../../lib/providers/appDataStoreProvider";
import useHydrated from "../../../lib/hooks/useHydrated";
import type { Companion } from "../../../data/domain/companions";
import { Item } from "../../../data/domain/items";
import type { Player } from "../../../data/domain/player";
import type { Divinity } from "../../../data/domain/world-5/divinity";
import { Hole } from "../../../data/domain/world-5/hole/hole";
import type { Study, StudyEffect } from "../../../data/domain/world-5/hole/hole";
import type { Summoning } from "../../../data/domain/world-6/summoning";
import type { Account } from "../../../data/domain/account";
import type { Villager, VillagerCharacterRate } from "../../../data/domain/world-5/hole/villager";
import { commaNotation, nFormatter, notateNumber } from "../../../data/utility";


// Dimensions come from the inspected HolePOI art map. Jars uses neutral art, not the saved aesthetic.
const cavernArt = [
    { name: "Well", location: "HolePOI0", width: 287, height: 61 },
    { name: "Motherlode", location: "HolePOI1", width: 125, height: 104 },
    { name: "Dawg Den", location: "HolePOI2", width: 187, height: 93 },
    { name: "Bravery", location: "HolePOI3", width: 141, height: 161 },
    { name: "Bell", location: "HolePOI4", width: 260, height: 166 },
    { name: "Harp", location: "HolePOI5", width: 106, height: 116 },
    { name: "Lamp", location: "HolePOI6", width: 183, height: 103 },
    { name: "Undying Hive", location: "HolePOI7", width: 100, height: 105 },
    { name: "Gloomie Mushroom Grotto", location: "HolePOI8", width: 195, height: 124 },
    { name: "Justice", location: "HolePOI9", width: 141, height: 161 },
    { name: "Jars", location: "HolePOI10_0", width: 93, height: 108 },
    { name: "Evertree", location: "HolePOI11", width: 177, height: 123 },
    { name: "Wisdom", location: "HolePOI12", width: 141, height: 161 },
    { name: "Gambit", location: "HolePOI13", width: 374, height: 125 },
    { name: "Temple", location: "HolePOI14", width: 167, height: 149 },
    { name: "Fountain", location: "HolePOI15", width: 186, height: 161 },
    { name: "Bottomless Trench", location: "HolePOI16", width: 186, height: 161 },
    { name: "Crystal Glunko Cove", location: "HolePOI17", width: 186, height: 161 },
];
const upgradeNames = ["Majik", "Schematics", "Studies", "Measurements"] as const;
const resourceCavernRailIndices = [1, 7, 11, 16];
const resourceCavernResourceNames: Record<number, string> = { 1: "Ore", 7: "Flies", 11: "Everlogs", 16: "Fish" };
const resourceCavernSynergyIds: Record<number, number[]> = { 1: [58, 15], 7: [41], 11: [80], 16: [94] };
const genuineTips = new Set([0, 2, 3, 4, 9, 13]);
type Tab = "Villagers" | "Upgrades" | "Caverns";

function number(value: number | null, reason?: string | null): string {
    return value === null ? `Unavailable${reason ? `: ${reason}` : ""}` : notateNumber(value);
}
function exact(value: number | null, reason?: string | null): string {
    return value === null ? number(null, reason) : value.toLocaleString("en-US", { maximumFractionDigits: 20 });
}
function precise(value: number, suffix: string): string {
    if (suffix === "") return value.toLocaleString("en-US", { maximumFractionDigits: 20 });
    return `${Number.isInteger(value) ? commaNotation(value) : nFormatter(value, "MultiplierInfo")}${suffix}`;
}

function Portrait({ index }: { index: number }) {
    return <Box width="56px" height="64px" flex={false} style={{ overflow: "hidden" }}>
        <IconImage data={{ location: `HoleUIvillager${index}`, width: 303, height: 64 }} />
    </Box>;
}

function CavernImage({ index, width = 64, height = 56 }: { index: number; width?: number; height?: number }) {
    const image = cavernArt[index];
    const scale = Math.min(width / image.width, height / image.height);
    return <Box width={`${width}px`} height={`${height}px`} flex={false} align="center" justify="center" data-cavern-art={index}>
        <IconImage data={image} scale={scale} />
    </Box>;
}

function Progress({ current, required, label }: {
    current: number; required: number; label: string;
}) {
    return <Box gap="xxsmall">
        <Text size="xsmall" color="accent-2">{label}</Text>
        <Text size="small">{notateNumber(current)} / {notateNumber(required)}</Text>
        {required > 0 && <Box background="grey-1" height="8px" overflow="hidden" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={required} aria-valuenow={current}>
            <Box background="brand" height="8px" flex={false} style={{ width: `${100 * Math.min(1, Math.max(0, current / required))}%` }} />
        </Box>}
    </Box>;
}


function equalRate(left: VillagerCharacterRate, right: VillagerCharacterRate): boolean {
    return left.expPerHour === right.expPerHour && left.statueBonus === right.statueBonus && left.statueFactor === right.statueFactor
        && left.inputs.roleMultiplier === right.inputs.roleMultiplier && left.inputs.opalExp === right.inputs.opalExp
        && left.inputs.accountMultiplier === right.inputs.accountMultiplier && left.inputs.exoticBonus === right.inputs.exoticBonus
        && left.inputs.arcadeBonus === right.inputs.arcadeBonus && left.inputs.grimoireBonus === right.inputs.grimoireBonus
        && left.inputs.arcaneBonus === right.inputs.arcaneBonus && left.inputs.equalSpreadBonus === right.inputs.equalSpreadBonus
        && left.inputs.additiveBonus === right.inputs.additiveBonus
        && left.breakdown.value === right.breakdown.value;
}




function nextUnlock(villager: Villager, hole: Hole): string {
    const next = villager.nextUnlock;
    if (next.atMaximum) return "Nothing right now";
    const level = ` at level ${notateNumber(next.requiredLevel)}`;
    switch (next.kind) {
        case "cavern":
            return `Next cavern: ${next.identities.map(index => cavernArt[index].name).join(", ")}${level}`;
        case "schematic":
            return `Next schematic: ${next.identities.map(index => hole.schematics[index].data.name.replace(/_/g, " ")).join(", ")}${level} (availability, not construction)`;
        case "measurement":
            return `Next Measurement${level} (access, not purchase)`;
        case "majik-point":
            return `Next Majik point${level}`;
        case "study-rate":
            return `Study speed increase${level}`;
    }
}

function metricValue(value: number | null, reason?: string | null): string {
    return value === null ? `Unavailable${reason ? `: ${reason}` : ""}` : notateNumber(value);
}

function cavernOpalMetrics(hole: Hole, cavern: number): CavernMetric[] {
    return hole.cavernOpalSources
        .filter(source => source.owner === `cavern:${cavern}`)
        .map(source => ({
            label: "Earned Opals",
            value: metricValue(source.opals),
            image: Item.getImageData("Opal"),
            tooltip: exact(source.opals),
        }));
}
export default function HoleContent() {
    const { ref, minHeight, preserveScroll } = usePreservedScroll();
    const hydrated = useHydrated();
    const { data } = useAppDataStore(useShallow(state => ({ data: state.data.getData(), lastUpdated: state.lastUpdated })));
    const [tab, setTab] = useState<Tab>("Villagers");
    const [upgrade, setUpgrade] = useState<typeof upgradeNames[number]>("Studies");
    const [characterId, setCharacterId] = useState<number | null>(null);
    const [cavern, setCavern] = useState(0);
    const [search, setSearch] = useState("");
    const [showUnlocked, setShowUnlocked] = useState(false);
    const hole = data.get("hole") as Hole;

    if (!hydrated) {
        return <Box gap="small"><Heading level="2" size="medium" style={{ fontWeight: "normal" }}>The Hole</Heading><Text>Waiting for imported account data.</Text></Box>;
    }
    const account = data.get("account") as Account;

    const characters = (data.get("players") as Player[]).map(player => ({ playerId: player.playerID, playerName: player.playerName }));
    const rates = hole.villagers.map(villager => villager.characterRates);
    const equal = characters.length > 0 && rates.every(rows => {
        const first = rows[0];
        return rows.length === characters.length && first !== undefined && rows.every(rate => equalRate(first, rate));
    });
    const selectedSharedRate = equal
        ? rates[0]?.[0]
        : characterId === null
            ? rates[0]?.[0]
            : rates[0]?.find(rate => rate.playerId === characterId) ?? rates[0]?.[0];
    const sharedVillagerExpBreakdown = selectedSharedRate?.sharedBreakdown;
    const ledger = hole.opalLedger;
    const usefulLocations = hole.lanterns.locations.filter(location => location.quantity !== 0);
    const usefulOpalSources = ledger.sources.filter(source => source.opals === null || source.opals !== 0);
    const anotherTryState = !hole.anotherTry.access ? "Locked"
        : hole.anotherTry.affordable ? ""
            : `Not enough wishes (${exact(hole.anotherTry.availableWishes)} owned)`;
    const studies = hole.studies.map(study => {
        const effects = study.getEffects();
        const effectSearch = effects.map(effect => effect.key.replace(/-/g, " ")).join(" ");
        const skillingSearch = [1, 7, 11, 16].includes(study.index) ? "Cheaper layers in other skilling caverns" : "";
        return { study, effects, searchable: `${cavernArt[study.index].name} ${study.data.name.replace(/_/g, " ")} ${study.getDescription().replace(/_/g, " ")} ${effectSearch} ${skillingSearch}`.toLowerCase()};
    });
    const visibleStudies = studies.filter(view => (!showUnlocked || view.study.access === true) && view.searchable.includes(search.toLowerCase()));
    const part4Cavern = cavern === 0 || cavern === 4 || cavern === 5 || cavern === 6;
    const detailedCavern = part4Cavern || cavern === 2 || cavern === 3 || cavern === 8 || cavern === 9 || cavern === 10 || cavern === 12 || cavern === 13 || cavern === 14 || cavern === 15 || cavern === 17;
    const resourceCavernPosition = resourceCavernRailIndices.indexOf(cavern);
    const selectedResourceCavern = resourceCavernPosition < 0
        ? null
        : Object.values(hole.resourceCavrens.cavrens)[resourceCavernPosition];
    const onOpenStudies = () => preserveScroll(() => {
        setTab("Upgrades");
        setUpgrade("Studies");
    });
    const resourceCharacters = selectedResourceCavern === null ? [] : selectedResourceCavern.characterCapabilities
        .filter(character => character.meetsThreshold)
        .map(character => ({ playerId: character.playerID, playerName: character.playerName }));
    const selectedSynergy = selectedResourceCavern === null ? [] : (resourceCavernSynergyIds[cavern] ?? []).flatMap(index => {
        const schematic = hole.schematics[index];
        if (!schematic.built) return [];
        const effect = schematic.getEffects().find(entry => entry.key === `schematic:${index}:${index === 58 ? "bonus" : "intrinsic"}`);
        return [{ index, schematic, effect }];
    });

    return <Box gap="small" ref={ref} style={{ minWidth: 0, minHeight, fontVariantNumeric: "tabular-nums" }}>
        <Heading level="2" size="medium" style={{ fontWeight: "normal" }}>The Hole</Heading>
        <Box direction="row" gap="large" wrap align="center">
            <TipDisplay heading="Opal sources and allocation" size="small" maxWidth="560px" body={<Box gap="small" style={{ maxHeight: "40vh", overflowY: "auto", overflowWrap: "anywhere" }}>
                {["Caverns", "Other sources"].map(group => <Box key={group} gap="xxsmall" flex={false}>
                    <Text size="xsmall" weight="bold">{group}</Text>
                    {usefulOpalSources.filter(source => source.owner.startsWith("cavern:") === (group === "Caverns")).map(source => <Grid columns={["minmax(0, 1fr)", "auto"]} gap="small" key={source.id}>
                        <Text size="xsmall">{source.owner.startsWith("cavern:") && cavernArt[Number(source.owner.split(":")[1])] ? cavernArt[Number(source.owner.split(":")[1])].name : source.name.replace(/_/g, " ").replace(/\b[A-Z][A-Z]+\b/g, word => word[0] + word.slice(1).toLowerCase())}</Text>
                        <Text size="xsmall">{exact(source.opals)}</Text>
                    </Grid>)}
                </Box>)}
                {ledger.emperorSchematicFloorAdjustment !== null && ledger.emperorSchematicFloorAdjustment !== 0 && <Text size="xsmall">Emperor + schematic floor adjustment: {exact(ledger.emperorSchematicFloorAdjustment)}</Text>}
                {ledger.externalRoundingAdjustment !== null && ledger.externalRoundingAdjustment !== 0 && <Text size="xsmall">External subtotal rounding adjustment: {exact(ledger.externalRoundingAdjustment)}</Text>}
                <Text size="xsmall">Equal Spread: {precise(hole.allocationEffects.equalSpreadPercent, "%")}. Minimum unlocked-villager investment: {hole.allocationEffects.leastUnlockedInvestment.toLocaleString("en-US", { maximumFractionDigits: 20 })} Opals.</Text>
            </Box>}>
                <Box direction="row" gap="xsmall" align="center"><IconImage data={Item.getImageData("Opal")} scale={0.75} /><Text size="small">Opals</Text><Text size="small">{ledger.uninvested === null || ledger.earned === null ? number(null) : `${number(ledger.uninvested)} / ${number(ledger.earned)} available`}</Text><CircleInformation size="12px" /></Box>
            </TipDisplay>
            <Box direction="row" gap="xsmall" align="center">
                <IconImage data={Item.getImageData("Quest90")} scale={0.75} />
                <Text size="small">Lanterns</Text>
                <TipDisplay heading="Lantern stock" size="small" maxWidth="420px" body={<Box gap="xxsmall">
                    {usefulLocations.map(location => <Text size="xsmall" key={location.kind === "storage" ? "storage" : location.playerId}>{location.kind === "storage" ? "Storage" : `${location.playerName} inventory`}: {exact(location.quantity)}</Text>)}
                    {usefulLocations.length === 0 && <Text size="xsmall">Total stock: {exact(hole.lanterns.totalStock)}.</Text>}
                </Box>}>
                    <Box direction="row" gap="xsmall" align="center">
                        <Text size="small">{number(hole.lanterns.totalStock)}</Text>
                        <CircleInformation size="12px" />
                    </Box>
                </TipDisplay>
                <Text size="small">{number(hole.lanterns.usesToday)} / {hole.lanterns.dailyLimit} today</Text>
            </Box>
        </Box>
        <Box gap="small">
            <Box><ContentTabs<Tab> options={[{ value: "Villagers", label: "Villagers" }, { value: "Upgrades", label: "Upgrades" }, { value: "Caverns", label: "Caverns" }]} value={tab} onChange={value => preserveScroll(() => setTab(value))} /></Box>
            {tab === "Villagers" && <Box gap="small">
                <Box direction="row" gap="medium" align="center" wrap>
                    {sharedVillagerExpBreakdown && (
                        <BreakdownDisplay
                            breakdown={sharedVillagerExpBreakdown}
                            trigger={
                                <Text size="small" style={{ textDecoration: "underline dotted", textUnderlineOffset: "4px" }}>
                                    Shared Villager EXP bonuses
                                </Text>
                            }
                        />
                    )}
                    <TipDisplay heading="Another Try" size="small" maxWidth="460px" body={<Box gap="small" style={{ maxHeight: "40vh", overflowY: "auto", overflowWrap: "anywhere" }}>
                        {hole.anotherTry.resets.map(reset => <Box key={reset.category} gap="xxsmall"><Text size="xsmall" weight="bold">{reset.category}</Text><Text size="xsmall">Clears: {reset.clears.join("; ")}.</Text><Text size="xsmall">Retains: {reset.retains.join("; ")}.</Text></Box>)}
                    </Box>}><Box direction="row" gap="xsmall" align="center"><Text size="small">Another Try: {exact(hole.anotherTry.wishCost)} wishes{anotherTryState ? ` · ${anotherTryState}` : ""}</Text><CircleInformation size="12px" /></Box></TipDisplay>
                </Box>
                {!equal && characters.length > 0 && <Box direction="row" gap="small" align="center"><Text size="small">Character rates differ</Text><select aria-label="Inspect character rates" value={characterId ?? ""} onChange={event => setCharacterId(event.target.value === "" ? null : Number(event.target.value))} style={{ font: "inherit", color: "inherit", background: "#1E2127", padding: "8px" }}><option value="">Choose a character (optional)</option>{characters.map(character => <option key={character.playerId} value={character.playerId}>{character.playerName}</option>)}</select></Box>}
                <Grid columns={["minmax(0, 1fr)", "minmax(0, 1fr)", "minmax(0, 1fr)"]} gap="small">{hole.villagers.map(villager => {
                    const rows = rates[villager.index];
                    const matched = equal ? rows[0] : characterId === null ? null : rows.find(rate => rate.playerId === characterId);
                    const rateText = matched
                        ? notateNumber(matched.expPerHour)
                        : characterId !== null
                            ? number(null, "This character's rate is unavailable.")
                            : rows.length > 0
                                ? `${notateNumber(Math.min(...rows.map(rate => rate.expPerHour)))}–${notateNumber(Math.max(...rows.map(rate => rate.expPerHour)))}`
                                : number(null, "No character rates are available.");
                    const enthusiasm = hole.allocationEffects.opalEnthusiasm[villager.index];
                    return <ShadowBox key={villager.index} background="dark-1" pad="medium" gap="small" style={{ minWidth: 0 }}>
                        <Box gap="small">
                            <Box direction="row" gap="small" align="center"><Portrait index={villager.index} /><Box flex><Text>{villager.name}</Text><Text size="xsmall" color="accent-2">{villager.title}</Text></Box><TextAndLabel label="Level" text={notateNumber(villager.level)} textSize="large" /></Box>
                            <Box direction="row" gap="medium">
                                <TextAndLabel label="Invested Opals" text={notateNumber(villager.opals)} tooltip={`Opal Enthusiasm: ${precise(enthusiasm.percent, "%")} from ${notateNumber(enthusiasm.investedTens)} invested tens.`} />
                                {matched ? (
                                    <ComponentAndLabel
                                        label="EXP/hour"
                                        component={
                                            <BreakdownDisplay
                                                breakdown={matched.villagerSummaryBreakdown}
                                                trigger={
                                                    <Text size="small" style={{ textDecoration: "underline dotted", textUnderlineOffset: "4px" }}>
                                                        {rateText}
                                                    </Text>
                                                }
                                            />
                                        }
                                    />
                                ) : (
                                    <TextAndLabel label="EXP/hour" text={rateText} />
                                )}
                            </Box>
                            <Progress current={villager.currentExp} required={villager.getExpRequirement()} label="EXP progress" />
                            <Text size="xsmall">{nextUnlock(villager, hole)}</Text>
                            {!villager.rescued && <Text size="xsmall">Not rescued</Text>}
                            {villager.claimReady && <Text size="xsmall">Ready to claim in game</Text>}
                        </Box>
                    </ShadowBox>;
                })}</Grid>
            </Box>}
            {tab === "Upgrades" && <ShadowBox flex={false}><Grid rows="1" columns={["25%", "75%"]}>
                <Box pad="medium" height="100%">{upgradeNames.map(name => <Box key={name}><LeftNavButton text={name} isActive={upgrade === name} clickHandler={() => preserveScroll(() => setUpgrade(name))} /></Box>)}</Box>
                <Box fill background="dark-1" pad="medium" gap="small" style={{ minWidth: 0 }}>
                    <Box direction="row" gap="small" align="center">
                        <Portrait index={upgrade === "Majik" ? 2 : upgrade === "Schematics" ? 1 : upgrade === "Measurements" ? 3 : 4} />
                        <Heading level="3" size="small" margin="none">{upgrade}</Heading>
                        {upgrade === "Studies" && (
                            <BreakdownDisplay
                                breakdown={hole.studyRateBreakdown}
                                trigger={
                                    <Text size="small" style={{ textDecoration: "underline dotted", textUnderlineOffset: "4px" }}>
                                        Study speed: {number(hole.studyRate)} progress/hour
                                    </Text>
                                }
                            />
                        )}
                    </Box>
                    {upgrade === "Majik" && <Majik hole={hole} divinity={data.get("divinity") as Divinity} companions={data.get("companions") as Companion[]} />}
                    {upgrade === "Schematics" && <Schematics hole={hole} />}
                    {upgrade === "Measurements" && <Measurements hole={hole} />}
                    {upgrade === "Studies" && <>
                        <Box direction="row" gap="small" align="center"><TextInput aria-label="Search Studies" placeholder="Search Studies" value={search} onChange={event => setSearch(event.target.value)} /><CheckBox label="Show unlocked" checked={showUnlocked} onChange={event => setShowUnlocked(event.target.checked)} />{search !== "" && <SmallButton label="Clear search" onClick={() => setSearch("")} style={{ whiteSpace: "nowrap", minWidth: "88px", flexShrink: 0 }} />}</Box>
                        <Text size="small" color="accent-2">{visibleStudies.length} of {hole.studies.length} Studies</Text>
                        {visibleStudies.length === 0 && <Text>No Studies match. Clear search or turn off Show unlocked.</Text>}
                        <Grid columns={["minmax(0, 1fr)", "minmax(0, 1fr)"]} gap="small">{visibleStudies.map(({ study, effects }) => <StudyCard key={study.index} study={study} effects={effects} />)}</Grid>
                    </>}
                </Box>
            </Grid></ShadowBox>}
            {tab === "Caverns" && <ShadowBox flex={false}><Grid rows="1" columns={["25%", "75%"]}>
                <Box pad="medium" height="100%">{cavernArt.map((image, index) => <Box direction="row" align="center" key={image.name}><CavernImage index={index} width={32} height={28} /><Box flex><LeftNavButton text={image.name} isActive={cavern === index} clickHandler={() => preserveScroll(() => setCavern(index))} /></Box></Box>)}</Box>
                <Box fill background="dark-1" pad="medium" gap="medium" style={{ minWidth: 0 }}>
                    <Box direction="row" gap="small" align="center"><CavernImage index={cavern} width={96} height={80} />{!detailedCavern && <Heading level="3" size="small" margin="none">{cavernArt[cavern].name}</Heading>}</Box>
                    {detailedCavern ? <Part4CavernDetails hole={hole} cavern={cavern} totalMoney={account.totalMoney} onOpenStudies={onOpenStudies} summoning={data.get("summoning") as Summoning} /> : selectedResourceCavern === null ? <>
                        <CavernMetricStrip metrics={cavernOpalMetrics(hole, cavern)} />
                        <Text size="small">Other cavern tools are not supported on this website yet.</Text>
                        <CavernStudySummary study={hole.studies[cavern]} onOpenStudies={onOpenStudies} />
                    </> : <>
                        <CavernMetricStrip metrics={[
                            {
                                label: cavern === 11 ? "Trunks" : cavern === 16 ? "Depth" : "Layers",
                                value: notateNumber(selectedResourceCavern.completedLayers),
                            },
                            {
                                label: `${resourceCavernResourceNames[cavern]} current / required`,
                                value: <Text size="small" color={selectedResourceCavern.resourceRequirementMet ? "status-ok" : undefined}>
                                    {notateNumber(selectedResourceCavern.resourceCurrent)} / {notateNumber(selectedResourceCavern.resourceRequirement)}
                                </Text>,
                            },
                            ...(selectedResourceCavern.name === "Motherload" ? [{
                                label: "Lifetime ore",
                                value: notateNumber(hole.resourceCavrens.lifetimeMotherlodeOre),
                            }] : []),
                            {
                                label: "Efficiency required",
                                value: notateNumber(selectedResourceCavern.efficiencyThreshold),
                                tooltip: <ResourceCharactersTooltip characters={resourceCharacters} />,
                            },
                            {
                                label: "Claims remaining",
                                value: metricValue(hole.resourceCavrens.getRemainingSharedClaims()),
                                tooltip: <Box gap="xsmall">
                                    <Text size="xsmall">Six claims per day are shared across all four resource caverns.</Text>
                                    <Text size="xsmall">Claims are made manually in game.</Text>
                                </Box>,
                            },
                            ...selectedSynergy.map(({ index, schematic, effect }) => {
                                const label = ({ 58: "Bucket Fill Rate", 15: "Well bucket fill", 41: "Harp note production", 80: "Jar Rupie value", 94: "Fountain currency" } as Record<number, string>)[index];
                                const value = effect && typeof effect.value === "number"
                                    ? index === 58 ? `${effect.value > 0 ? "+" : ""}${precise(effect.value, "/hr")}` : precise(effect.value, "×")
                                    : number(null, effect ? undefined : "Schematic effect is unavailable.");
                                const description = schematic.getDescription().replace(/_/g, " ");
                                return { label, value, tooltip: description || undefined };
                            }),
                        ]} />
                        {selectedSynergy.length === 0 && <Text size="small">No owned relevant benefits.</Text>}
                        <CavernStudySummary study={hole.studies[cavern]} onOpenStudies={onOpenStudies} />
                    </>}
                </Box>
            </Grid></ShadowBox>}
        </Box>
    </Box>;
}

function StudyCard({ study, effects }: { study: Study; effects: StudyEffect[] }) {
    const active = study.access && (study.participation === "target" || study.participation === "neighbor");
    const description = study.level >= 1 && genuineTips.has(study.index) ? study.getDescription().replace(/_/g, " ") : null;
    const art = <Box direction="row" gap="xxsmall" align="center"><CavernImage index={study.index} />{description !== null && <CircleInformation size="small" />}</Box>;
    return <ShadowBox background="dark-1" pad="medium" gap="small" border={active ? { color: "green-1", size: "1px" } : undefined} data-participation={study.participation} data-access={String(study.access)} style={{ minWidth: 0 }}>
        <Box gap="small" style={{ opacity: 1 }}>
            <Box direction="row" gap="small" align="center">{description !== null ? <TipDisplay heading={`${cavernArt[study.index].name} Study`} body={<Text>{description}</Text>} maxWidth="420px"><Box>{art}</Box></TipDisplay> : art}<Box flex><Text>{cavernArt[study.index].name}</Text><Text size="large">Level {number(study.level)}</Text></Box></Box>
            <Benefit index={study.index} effects={effects} dailyPurchases={study.dailyCoveUpgradesPurchased} />
            <Progress current={study.progress} required={study.getRequirement()} label="Progress to next level" />
        </Box>
        {study.access === false && <Text size="small">Locked</Text>}
        {study.claimReady && <Text size="small">Ready to claim in game</Text>}
    </ShadowBox>;
}
