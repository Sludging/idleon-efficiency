"use client"

import {
    Anchor,
    Box,
    Heading,
    Text,
} from 'grommet'
import { useMemo, useState, type ReactNode } from 'react';
import { Sneaking as SneakingDomain } from '../../../data/domain/world-6/sneaking';
import IconImage from '../../../components/base/IconImage';
import { Player } from '../../../data/domain/player';
import TextAndLabel, { ComponentAndLabel } from '../../../components/base/TextAndLabel';
import { commaNotation, nFormatter } from '../../../data/utility';
import { PlayerActivitySection } from '../../../components/world-6/sneaking/playerActivitySection';
import { JadeUpgrades } from '../../../components/world-6/sneaking/jadeUpgrades';
import { SneakingUpgrades } from '../../../components/world-6/sneaking/sneakingUpgrades';
import ContentTabs from '../../../components/base/ContentTabs';
import { PristineCharmSection } from '../../../components/world-6/sneaking/pristineCharmsSection';
import { SneakingInventory } from '../../../components/world-6/sneaking/sneakingInventory';
import { BeanstalkingDisplay } from '../../../components/world-6/sneaking/beanstacking';
import { useAppDataStore } from '../../../lib/providers/appDataStoreProvider';
import { useShallow } from 'zustand/react/shallow';
import useHydrated from '../../../lib/hooks/useHydrated';
import { MasteryDisplay } from '../../../components/world-6/sneaking/mastery';
import { GemstonesDisplay } from '../../../components/world-6/sneaking/gemstones';
import { SneakingSetupOptimizer } from '../../../components/world-6/sneaking/sneakingSetupOptimizer';
import { SneakingUpgradeOptimizer } from '../../../components/world-6/sneaking/sneakingUpgradeOptimizer';

type SneakingTab = "Twins & Gear" | "Upgrades" | "Mastery & Collectibles" | "Optimizer";

const SNEAKING_TABS: readonly { value: SneakingTab; label: string }[] = [
    { value: "Twins & Gear", label: "Twins & Gear" },
    { value: "Upgrades", label: "Upgrades" },
    { value: "Mastery & Collectibles", label: "Mastery & Collectibles" },
    { value: "Optimizer", label: "Optimizer" },
];

function SectionJumpBar({ items }: { items: readonly { id: string; label: string }[] }) {
    return (
        <Box direction="row" wrap align="center" style={{ columnGap: "12px", rowGap: "4px" }}>
            <Text size="xsmall" color="accent-2">Jump to:</Text>
            {items.map((item, idx) => (
                <Box key={item.id} direction="row" align="center" gap="xsmall">
                    {idx > 0 && <Text size="xsmall" color="grey-2">·</Text>}
                    <Anchor href={`#${item.id}`} size="xsmall" color="brand" label={item.label} />
                </Box>
            ))}
        </Box>
    );
}

function SneakingSection({
    id,
    title,
    meta,
    divider = false,
    children,
}: {
    id: string;
    title: string;
    meta?: string;
    divider?: boolean;
    children: ReactNode;
}) {
    return (
        <Box
            as="section"
            id={id}
            gap="small"
            pad={divider ? { top: "medium" } : undefined}
            border={divider ? { side: "top", color: "grey-1" } : undefined}
        >
            <Box direction="row" wrap align="baseline" justify="between" style={{ columnGap: "12px", rowGap: "4px" }}>
                <Heading level="3" size="small" margin="none" style={{ fontWeight: 600 }}>
                    {title}
                </Heading>
                {meta && <Text size="xsmall" color="accent-2">{meta}</Text>}
            </Box>
            {children}
        </Box>
    );
}

function Sneaking() {
    const hydrated = useHydrated();
    const [activeTab, setActiveTab] = useState<SneakingTab>("Twins & Gear");

    const { theData, lastUpdated } = useAppDataStore(useShallow(
        (state) => ({ theData: state.data.getData(), lastUpdated: state.lastUpdated })
    ));
    const sneaking = theData.get("sneaking") as SneakingDomain;
    const players = theData.get("players") as Player[];

    const jadeUpgrades = useMemo(() => {
        if (!sneaking) {
            return []
        }

        return sneaking.jadeUpgrades?.slice().sort((upgrade1, upgrade2) => upgrade1.displayOrder > upgrade2.displayOrder ? 1 : -1);
    }, [sneaking, lastUpdated])

    if (!hydrated || !sneaking || !players) {
        return <>Loading...</>
    }

    const usedInventorySlots = sneaking.inventory.filter(Boolean).length;
    const purchasedEmporiumCount = jadeUpgrades.filter((u) => u.purchased).length;
    const earnedMasteryCount = sneaking.masteryRewards.filter((r) => r.earned).length;
    const unlockedPristineCount = sneaking.pristineCharms.filter((c) => c.unlocked).length;
    const activeBeanstalkCount = sneaking.beanstalking.bonuses.filter((b) => b.level > 0).length;

    return (
        <Box>
            <Heading level="2" size="medium" style={{ fontWeight: 'normal' }}>Sneaking</Heading>
            <Box direction="row" align="center" wrap margin={{ top: 'small', bottom: 'medium' }} style={{ columnGap: '24px', rowGap: '12px' }}>
                <ComponentAndLabel
                    label="Jade"
                    component={
                        <Box gap="xsmall" direction="row" align="center">
                            <IconImage data={SneakingDomain.getJadeImageData()} scale={0.7} />
                            <Text size="large">{nFormatter(sneaking.jade)}</Text>
                        </Box>
                    }
                />
                <Box direction="row" wrap pad={{ left: 'medium' }} border={{ side: 'left', color: 'grey-1' }} style={{ columnGap: '24px', rowGap: '12px' }}>
                    {!sneaking.pristineCharms.every(charm => charm.unlocked) && (
                        <TextAndLabel
                            label="Pristine rolls remaining"
                            text={`${commaNotation(sneaking.dailyCharmRolls.pristineRemaining)} / ${commaNotation(sneaking.dailyCharmRolls.pristineRollLimit)}`}
                            textSize="large"
                            labelSize="xsmall"
                            tooltip={`Only the first ${sneaking.dailyCharmRolls.pristineRollLimit} normal charm drops each day can become Pristine Charms.`}
                        />
                    )}
                    <TextAndLabel
                        label="Symbol rolls remaining"
                        text={sneaking.dailyCharmRolls.symbolsUnlocked
                            ? `${commaNotation(sneaking.dailyCharmRolls.symbolRemaining)} / ${commaNotation(sneaking.dailyCharmRolls.symbolRollLimit)}`
                            : `${commaNotation(sneaking.dailyCharmRolls.symbolRemaining)} / ${commaNotation(sneaking.dailyCharmRolls.symbolRollLimit)} (Locked)`}
                        textSize="large"
                        labelSize="xsmall"
                        tooltip={sneaking.dailyCharmRolls.symbolsUnlocked
                            ? `Only the first ${sneaking.dailyCharmRolls.symbolRollLimit} normal charm drops each day can become Symbols.`
                            : `Unlock Strange Symbols to let normal charm drops become Symbols. Only the first ${sneaking.dailyCharmRolls.symbolRollLimit} normal charm drops each day get this chance.`}
                    />
                    <TextAndLabel
                        label="Omnijade"
                        text={`${commaNotation(sneaking.omnijade.getAvailableCount())} / ${commaNotation(sneaking.omnijade.getOwnedCount())}`}
                        textSize="large"
                        labelSize="xsmall"
                        tooltip={
                            <Box>
                                <Text size="xsmall">Knowledge: {commaNotation(sneaking.omnijade.getSources().knowledge)}</Text>
                                <Text size="xsmall">Pipsqueak: {commaNotation(sneaking.omnijade.getSources().pipsqueak)}</Text>
                            </Box>
                        }
                    />
                </Box>
            </Box>
            <Box gap="medium">
                <ContentTabs
                    options={SNEAKING_TABS}
                    value={activeTab}
                    onChange={setActiveTab}
                />

                {activeTab === "Twins & Gear" && (
                    <Box gap="large">
                        <SectionJumpBar
                            items={[
                                { id: "sneaking-twins", label: `Ninja Twins (${sneaking.players.length})` },
                                { id: "sneaking-inventory", label: `Inventory (${usedInventorySlots}/${sneaking.inventory.length})` },
                            ]}
                        />
                        <SneakingSection
                            id="sneaking-twins"
                            title="Ninja Twins"
                            meta={`${sneaking.players.length} characters · Mastery ${sneaking.selectedMastery}`}
                        >
                            <PlayerActivitySection
                                sneakingPlayers={sneaking.players}
                                players={players}
                                floors={sneaking.floors}
                                selectedMastery={sneaking.selectedMastery}
                            />
                        </SneakingSection>
                        <SneakingSection
                            id="sneaking-inventory"
                            title="Inventory"
                            meta={`${usedInventorySlots} / ${sneaking.inventory.length} slots used`}
                            divider
                        >
                            <SneakingInventory inventory={sneaking.inventory} />
                        </SneakingSection>
                    </Box>
                )}

                {activeTab === "Upgrades" && (
                    <Box gap="large">
                        <SectionJumpBar
                            items={[
                                { id: "sneaking-upgrades", label: "Sneaking Upgrades" },
                                { id: "sneaking-emporium", label: `The Jade Emporium (${purchasedEmporiumCount}/${jadeUpgrades.length})` },
                            ]}
                        />
                        <SneakingSection
                            id="sneaking-upgrades"
                            title="Sneaking Upgrades"
                        >
                            <SneakingUpgrades currentJade={sneaking.jade} upgrades={sneaking.sneakingUpgrades} omnijade={sneaking.omnijade} />
                        </SneakingSection>
                        <SneakingSection
                            id="sneaking-emporium"
                            title="The Jade Emporium"
                            meta={`${purchasedEmporiumCount} / ${jadeUpgrades.length} unlocked`}
                            divider
                        >
                            <JadeUpgrades currentJade={sneaking.jade} jadeUpgrades={jadeUpgrades} />
                        </SneakingSection>
                    </Box>
                )}

                {activeTab === "Mastery & Collectibles" && (
                    <Box gap="large">
                        <SectionJumpBar
                            items={[
                                { id: "sneaking-mastery", label: `Mastery (${earnedMasteryCount}/${sneaking.masteryRewards.length})` },
                                { id: "sneaking-gemstones", label: "Gemstones" },
                                { id: "sneaking-pristine", label: `Pristine Charms (${unlockedPristineCount}/${sneaking.pristineCharms.length})` },
                                ...(sneaking.beanstalking.unlocked
                                    ? [{ id: "sneaking-beanstalk", label: `Beanstalk (${activeBeanstalkCount}/${sneaking.beanstalking.bonuses.length})` }]
                                    : []),
                            ]}
                        />
                        <SneakingSection
                            id="sneaking-mastery"
                            title="Mastery"
                            meta={`${earnedMasteryCount} / ${sneaking.masteryRewards.length} rewards earned`}
                        >
                            <MasteryDisplay rewards={sneaking.masteryRewards} />
                        </SneakingSection>
                        <SneakingSection
                            id="sneaking-gemstones"
                            title="Gemstones"
                            divider
                        >
                            <GemstonesDisplay gemstones={sneaking.gemstones} />
                        </SneakingSection>
                        <SneakingSection
                            id="sneaking-pristine"
                            title="Pristine Charms"
                            meta={`${unlockedPristineCount} / ${sneaking.pristineCharms.length} unlocked`}
                            divider
                        >
                            <PristineCharmSection charms={sneaking.pristineCharms} />
                        </SneakingSection>
                        {sneaking.beanstalking.unlocked && (
                            <SneakingSection
                                id="sneaking-beanstalk"
                                title="Beanstalk"
                                meta={`${activeBeanstalkCount} / ${sneaking.beanstalking.bonuses.length} active`}
                                divider
                            >
                                <BeanstalkingDisplay beanstalking={sneaking.beanstalking} />
                            </SneakingSection>
                        )}
                    </Box>
                )}

                {activeTab === "Optimizer" && (
                    <Box gap="large">
                        <SectionJumpBar
                            items={[
                                { id: "sneaking-setup-optimizer", label: "Ninja Twins Setup" },
                                { id: "sneaking-upgrade-optimizer", label: "Jade Upgrades" },
                            ]}
                        />
                        <SneakingSection
                            id="sneaking-setup-optimizer"
                            title="Ninja Twins Setup Optimizer"
                        >
                            <SneakingSetupOptimizer />
                        </SneakingSection>
                        <SneakingSection
                            id="sneaking-upgrade-optimizer"
                            title="Jade Upgrades Optimizer"
                            divider
                        >
                            <SneakingUpgradeOptimizer />
                        </SneakingSection>
                    </Box>
                )}
            </Box>
        </Box>
    )
}

export default Sneaking;
