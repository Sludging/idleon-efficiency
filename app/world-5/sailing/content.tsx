"use client"

import {
    Box,
    CheckBox,
    Grid,
    Heading,
    ResponsiveContext,
    Select,
    Text,
} from 'grommet'
import { CircleInformation, FormNext, Lock } from 'grommet-icons';
import { useContext, useMemo, useState } from 'react';
import IconImage from '../../../components/base/IconImage';
import BreakdownDisplay from '../../../components/base/BreakdownDisplay';
import ShadowBox, { ShadowHoverBox } from '../../../components/base/ShadowBox';

import ContentTabs from '../../../components/base/ContentTabs';
import TextAndLabel, { ComponentAndLabel } from '../../../components/base/TextAndLabel';
import { TimeDisplaySize, TimeDown } from '../../../components/base/TimeDisplay';
import TipDisplay, { TipDirection } from '../../../components/base/TipDisplay';
import { BoatUpgradeType, CaptainTrait, IslandStatus, Sailing as SailingDomain } from '../../../data/domain/world-5/sailing/sailing';
import { buildBoatArtifactFindBreakdown } from '../../../data/domain/world-5/sailing/artifactChance';
import type { Player } from '../../../data/domain/player';
import { ArtifactStatus } from '../../../data/domain/world-5/sailing/artifacts';
import { nFormatter, range } from '../../../data/utility';
import styled from 'styled-components';
import { useAppDataStore } from '../../../lib/providers/appDataStoreProvider';
import useHydrated from '../../../lib/hooks/useHydrated';
import { useShallow } from 'zustand/react/shallow';

const BlankBox = styled.div`
height: 10px;
width: 10px;
border: 1px solid black;
`

const BlackBox = styled.div`
height: 10px;
width: 10px;
border: 1px solid black;
background-color: black;
`

function ShipsDisplay({ silkRodeChip, starSignEquipped }: { silkRodeChip: boolean, starSignEquipped: boolean }) {
    const { theData } = useAppDataStore(useShallow(
        (state) => ({ theData: state.data.getData(), lastUpdated: state.lastUpdated })
    ));

    const sailing = theData.get("sailing") as SailingDomain;

    if (!sailing) {
        return null;
    }

    return (
        <Box gap="medium">
            <Text size="xsmall">* Ship speed and loot upgrades hit milestones every 7 and 8 levels respectively. Hover over the boats to see progress and total cost to next milestone.</Text>
            <Grid columns={{ size: 'auto', count: 4 }}>
                {
                    sailing.boats.map((boat, index) => (
                        <TipDisplay
                            key={index}
                            direction={TipDirection.Down}
                            heading='Upgrade Milestones'
                            body={
                                <Box>
                                    <Text size="small">Loot ({boat.lootUpgrades}):</Text>
                                    <Box direction="row" gap="1px">
                                        {
                                            range(boat.lootUpgrades - (boat.lootUpgrades % 8), boat.lootUpgrades - (boat.lootUpgrades % 8) + 8).map((upgrade, index) => {
                                                return (
                                                    <Box key={index}>
                                                        {upgrade < boat.lootUpgrades ? <BlackBox /> : <BlankBox />}
                                                    </Box>
                                                )
                                            })
                                        }
                                        <Box direction="row" gap="xsmall" align="center" margin={{ left: 'small' }}>
                                            <IconImage data={SailingDomain.getLootImageData(boat.getLootUpgradeType())} scale={1} />
                                            <Text color={sailing.loot[boat.getLootUpgradeType()] > boat.getUpgradeCostTillLevel(BoatUpgradeType.Loot, boat.lootUpgrades - (boat.lootUpgrades % 8) + 8) ? 'green-1' : 'accent-1'} size="small">{nFormatter(boat.getUpgradeCostTillLevel(BoatUpgradeType.Loot, boat.lootUpgrades - (boat.lootUpgrades % 8) + 8))}</Text>
                                        </Box>
                                    </Box>
                                    <Text size="small">Speed ({boat.speedUpgrades}):</Text>
                                    <Box direction="row" gap="1px">
                                        {
                                            range(boat.speedUpgrades - (boat.speedUpgrades % 7), boat.speedUpgrades - (boat.speedUpgrades % 7) + 7).map((upgrade, index) => {
                                                return (
                                                    <Box key={index}>
                                                        {upgrade < boat.speedUpgrades ? <BlackBox /> : <BlankBox />}
                                                    </Box>
                                                )
                                            })
                                        }
                                        <Box direction="row" gap="xsmall" align="center" margin={{ left: 'small' }}>
                                            <IconImage data={SailingDomain.getLootImageData(boat.getSpeedUpgradeType())} scale={1} />
                                            <Text color={sailing.loot[boat.getSpeedUpgradeType()] > boat.getUpgradeCostTillLevel(BoatUpgradeType.Speed, boat.speedUpgrades - (boat.speedUpgrades % 7) + 7) ? 'green-1' : 'accent-1'} size="small">{nFormatter(boat.getUpgradeCostTillLevel(BoatUpgradeType.Speed, boat.speedUpgrades - (boat.speedUpgrades % 7) + 7))}</Text>
                                        </Box>
                                    </Box>
                                </Box>
                            }
                        >
                            <ShadowHoverBox background="dark-1" pad="medium" margin={{ right: 'small', bottom: 'small' }} gap="xsmall">
                                <Text size="small">Boat {boat.index + 1} (LV {(boat.lootUpgrades + boat.speedUpgrades).toString()})</Text>
                                <Grid columns={["35%", "15%", "20%", "30%"]} justifyContent="start" align="center">
                                    <Box direction="row" gap="xsmall" align='center'>
                                        <IconImage data={CaptainTrait.getLootImageData()} scale={0.7} />
                                        <Text size="xsmall">{nFormatter(Math.round(boat.getLootValue()))}</Text>
                                    </Box>
                                    <FormNext color="grey-2" size="16px" />
                                    <Text size="xsmall">{nFormatter(Math.round(boat.getLootValue({ lootUpgrades: boat.lootUpgrades + 1 })))}</Text>
                                    <Box direction="row" gap="xsmall" align="center" margin={{ left: 'xsmall' }}>
                                        <IconImage data={SailingDomain.getLootImageData(boat.getLootUpgradeType())} scale={0.8} />
                                        <Text color={sailing.loot[boat.getLootUpgradeType()] > boat.getUpgradeCost(BoatUpgradeType.Loot) ? 'green-1' : 'accent-1'} size="xsmall">{nFormatter(boat.getUpgradeCost(BoatUpgradeType.Loot))}</Text>
                                    </Box>
                                    <Box direction="row" gap="xsmall" align='center'>
                                        <IconImage data={CaptainTrait.getSpeedImageData()} scale={0.7} />
                                        <Text size="xsmall">{nFormatter(Math.round(boat.getSpeedValue({ starSignEquipped: starSignEquipped, silkRodeEquipped: silkRodeChip })))}</Text>
                                    </Box>
                                    <FormNext color="grey-2" size="16px" />
                                    <Text size="xsmall">{nFormatter(Math.round(boat.getSpeedValue({ starSignEquipped: starSignEquipped, silkRodeEquipped: silkRodeChip, speedUpgrades: (boat.speedUpgrades + 1) })))}</Text>
                                    <Box direction="row" gap="xsmall" align="center" margin={{ left: 'xsmall' }}>
                                        <IconImage data={SailingDomain.getLootImageData(boat.getSpeedUpgradeType())} scale={0.8} />
                                        <Text color={sailing.loot[boat.getSpeedUpgradeType()] > boat.getUpgradeCost(BoatUpgradeType.Speed) ? 'green-1' : 'accent-1'} size="xsmall">{nFormatter(boat.getUpgradeCost(BoatUpgradeType.Speed))}</Text>
                                    </Box>
                                </Grid>
                            </ShadowHoverBox>
                        </TipDisplay>
                    ))
                }
                {
                    sailing.boatsUnlocked < 20 &&
                    <ShadowBox style={{ opacity: 0.8 }} background="dark-2" key="nextCapSlot" pad="medium" margin={{ right: 'small', bottom: 'small' }} gap="xsmall">
                        <Text size="small">Boat {sailing.boatsUnlocked + 1}</Text>
                        <ComponentAndLabel
                            label="Unlock Cost"
                            component={
                                <Box direction="row" gap="xsmall" align="center">
                                    <IconImage data={SailingDomain.getLootImageData(0)} scale={0.8} />
                                    <Text color={sailing.loot[0] > sailing.nextCaptainCost() ? 'green-1' : 'accent-1'}>{nFormatter(sailing.nextBoatCost())}</Text>
                                </Box>
                            }
                        />
                    </ShadowBox>
                }
            </Grid>
        </Box>
    )
};

function CaptainsDisplay() {
    const { theData } = useAppDataStore(useShallow(
        (state) => ({ theData: state.data.getData(), lastUpdated: state.lastUpdated })
    ));

    const sailing = theData.get("sailing") as SailingDomain;

    if (!sailing) {
        return null;
    }

    return (
        <Box gap="medium">
            <Grid columns={{ size: 'small' }}>
                {
                    sailing.captains.map((captain, index) => (
                        <ShadowBox background="dark-1" key={index} pad="medium" margin={{ right: 'small', bottom: 'small' }} gap="xsmall">
                            <Text size="small">Captain  {String.fromCharCode(64 + captain.index + 1)}</Text>
                            <Box direction="row" gap="small">
                                <TextAndLabel
                                    label="Level"
                                    labelSize='xsmall'
                                    textSize='xsmall'
                                    text={captain.level.toString()}
                                />
                                <TextAndLabel
                                    label="Exp"
                                    labelSize='xsmall'
                                    textSize='xsmall'
                                    text={`${nFormatter(captain.currentXP)}/${nFormatter(captain.getExpForNextLevel())}`}
                                />
                            </Box>
                            <Box pad={{ vertical: 'xsmall' }} gap="xsmall" border={{ side: 'top', color: 'grey-2', size: '1px' }}>
                                {
                                    captain.traits.map((trait, tIndex) => (
                                        <Box direction="row" key={tIndex} gap="xsmall" align="start">
                                            <Box title={trait.bonus.bonus}>
                                                <IconImage data={trait.getImageData()} scale={0.8} />
                                            </Box>
                                            <Text size="xsmall">{trait.getBonusText()}</Text>
                                        </Box>
                                    ))
                                }
                            </Box>
                        </ShadowBox>
                    ))
                }
                {
                    sailing.captainsUnlocked < 20 &&
                    <ShadowBox style={{ opacity: 0.8 }} background="dark-2" key="nextCapSlot" pad="medium" margin={{ right: 'small', bottom: 'small' }} gap="xsmall">
                        <Text size="small">Captain {sailing.captainsUnlocked + 1}</Text>
                        <ComponentAndLabel
                            label="Unlock Cost"
                            component={
                                <Box direction="row" gap="xsmall" align="center">
                                    <IconImage data={SailingDomain.getLootImageData(0)} scale={0.8} />
                                    <Text color={sailing.loot[0] > sailing.nextCaptainCost() ? 'green-1' : 'accent-1'}>{nFormatter(sailing.nextCaptainCost())}</Text>
                                </Box>
                            }
                        />
                    </ShadowBox>
                }
            </Grid>
        </Box>
    )
};

function ArtifactDisplay() {
    const [hideUnobtained, setHideUnobtained] = useState(false);
    const { theData, lastUpdated } = useAppDataStore(useShallow(
        (state) => ({ theData: state.data.getData(), lastUpdated: state.lastUpdated })
    ));
    const sailing = theData.get("sailing") as SailingDomain;

    const size = useContext(ResponsiveContext);

    const artifactsToShow = useMemo(() => {
        if (!sailing) {
            return [];
        }

        if (hideUnobtained) {
            return sailing.artifacts.filter(artifact => artifact.status != ArtifactStatus.Unobtained);
        }

        return sailing.artifacts;
    }, [sailing, hideUnobtained, lastUpdated])

    if (!sailing) {
        return null;
    }

    return (
        <Box>
            <Box margin={{ bottom: 'small' }}>
                <CheckBox
                    checked={hideUnobtained}
                    label="Hide unobtained"
                    onChange={(event) => setHideUnobtained(event.target.checked)}
                />
            </Box>
            <Grid columns={{ size: 'auto', count: (size == "small" ? 2 : 6) }}>
                {
                    artifactsToShow.map((artifact, aIndex) => (
                        <ShadowBox style={{ opacity: artifact.status == ArtifactStatus.Unobtained ? 0.5 : 1 }} background={artifact.status == ArtifactStatus.Unobtained ? "dark-2" : "dark-1"} key={aIndex} pad="medium" margin={{ right: 'small', bottom: 'small' }} gap="medium">
                            <Box direction="row" gap="xsmall" align="center" border={{ color: 'grey-1', side: 'bottom', size: '1px' }} pad={{ bottom: '16px' }}>
                                <IconImage data={artifact.getImageData()} scale={0.9} />
                                <Text>{artifact.data.name}</Text>
                                {!artifact.unlocked &&
                                    <TipDisplay
                                        size='small'
                                        heading={artifact.getUnlockText()}
                                        body=''
                                        direction={TipDirection.Down}
                                    >
                                        <Lock color='grey-2' size='16px' />
                                    </TipDisplay>
                                }
                            </Box>
                            {artifact.hasCalculatedBonus() &&
                                <TextAndLabel
                                    label="BONUS"
                                    labelSize='11px'
                                    textSize='small'
                                    text={artifact.getCalculatedBonusText()}
                                />
                            }
                            <Box justify='between' fill>
                                <TextAndLabel
                                    label="BONUS TEXT"
                                    labelSize='11px'
                                    textSize='12px'
                                    text={artifact.getBonusText()}
                                />
                                <Box>
                                    {(() => {
                                        // We only show the current tier and the next tier, instead of showing all possible tiers.
                                        const tiers = [
                                            { status: ArtifactStatus.Ancient, label: "ANCIENT BONUS", getText: () => artifact.data.ancientBonus, labelColor: "#FFD700" },
                                            { status: ArtifactStatus.Eldritch, label: "ELDRITCH BONUS", getText: () => artifact.data.eldritchBonus!, labelColor: "#FFFFF0", },
                                            { status: ArtifactStatus.Sovereign, label: "SOVEREIGN BONUS", getText: () => artifact.data.sovereignBonus!, labelColor: "#7FFFD4" },
                                            { status: ArtifactStatus.Omnipotent, label: "OMNIPOTENT BONUS", getText: () => artifact.data.omnipotentBonus!, labelColor: "#4ec4ff" },
                                            { status: ArtifactStatus.Transcendent, label: "TRANSCENDENT BONUS", getText: () => artifact.data.transcendentBonus!, labelColor: "#756a6a" },
                                            { status: ArtifactStatus.Verisimilitude, label: "VERISIMILITUDE BONUS", getText: () => artifact.data.verisimilitudeBonus!, labelColor: "#D200FF" },
                                        ];

                                        const currentTierIndex = tiers.findIndex(tier => tier.status === artifact.status);
                                        let currentTier, nextTier = undefined;
                                        if (currentTierIndex === -1) {
                                            // If not in the tier list, means it's either unobtained or just obtained.
                                            // Only show the next tier which is Ancient.
                                            nextTier = tiers[0];
                                        } else {
                                            // else, find the information for the current and next tiers.
                                            currentTier = tiers[currentTierIndex];
                                            nextTier = tiers[currentTierIndex + 1];
                                        }

                                        return (
                                            <>
                                                {currentTier && <TextAndLabel
                                                    label={currentTier.label}
                                                    labelSize='xsmall'
                                                    labelColor={currentTier.labelColor}
                                                    textSize='12px'
                                                    textColor='green-1'
                                                    text={currentTier.getText()}
                                                    margin={{ bottom: nextTier ? 'small' : undefined }}
                                                />}
                                                {nextTier && (
                                                    <TextAndLabel
                                                        label={nextTier.label}
                                                        labelSize='xsmall'
                                                        labelColor={nextTier.labelColor}
                                                        textSize='12px'
                                                        textColor='grey-3'
                                                        text={nextTier.getText()}
                                                    />
                                                )}
                                            </>
                                        );
                                    })()}
                                </Box>
                            </Box>
                        </ShadowBox>
                    ))
                }
            </Grid>
        </Box>
    )
}

function OverviewDisplay({ silkRodeChip, starSignEquipped }: { silkRodeChip: boolean, starSignEquipped: boolean }) {
    const { theData } = useAppDataStore(useShallow(
        (state) => ({ theData: state.data.getData(), lastUpdated: state.lastUpdated })
    ));

    const sailing = theData.get("sailing") as SailingDomain;
    const players = (theData.get("players") as Player[]) ?? [];
    const [selectedPlayerId, setSelectedPlayerId] = useState<number>(0);

    if (!sailing) {
        return null;
    }

    const selectedPlayer = players.find(player => player.playerID === selectedPlayerId) ?? players[0];

    return (
        <Box pad="small">
            <Box direction="row" justify="between" align="center" wrap gap="small" margin={{ bottom: 'xsmall' }}>
                <Text size="xsmall">* Boat Loot and Speed values exclude captain traits so boats can be compared independently. Artifact Find includes the assigned captain.</Text>
                {players.length > 0 && selectedPlayer && (
                    <Box direction="row" align="center" gap="xsmall">
                        <Text size="xsmall" color="accent-2">Artifact Find Character (Artifosho):</Text>
                        <Box width="180px">
                            <Select
                                size="xsmall"
                                a11yTitle="Artifact Find Character (Artifosho)"
                                options={players}
                                labelKey="playerName"
                                valueKey={{ key: 'playerID', reduce: false }}
                                value={selectedPlayer}
                                onChange={({ option }) => setSelectedPlayerId(option.playerID)}
                            />
                        </Box>
                    </Box>
                )}
            </Box>
            {
                sailing.boats.map((boat, index) => {
                    const speedBreakdown = boat.getSpeedBreakdown({
                        starSignEquipped,
                        silkRodeEquipped: silkRodeChip,
                        includeCaptain: false,
                    });
                    const artifactFind = selectedPlayer
                        ? buildBoatArtifactFindBreakdown(theData, boat.index, selectedPlayer)
                        : undefined;
                    return (
                    <ShadowBox key={index} background="dark-1" pad="small" margin={{ bottom: 'small' }} wrap>
                        <Grid columns={["5%", "15%", "15%", "30%", "35%"]} align="center" fill>
                            <Box title={boat.assignIsland?.data.name ?? "Dock"} border={{ side: 'right', color: 'grey-3', size: '1px' }} pad={{ horizontal: 'small' }} fill align="center" justify='center'>
                                {boat.assignIsland && <IconImage data={boat.assignIsland?.getImageData()} />}
                            </Box>
                            <Box border={{ side: 'right', color: 'grey-3', size: '1px' }} pad={{ horizontal: 'small' }} fill align="center" justify='center'>
                                <Box direction="row" gap="small" align="center">
                                    <Text size="medium">{boat.index + 1}</Text>
                                    <Box>
                                        <Box direction="row" gap="xsmall" align='center'>
                                            <IconImage data={CaptainTrait.getLootImageData()} scale={0.8} />
                                            <Text size="xsmall">{nFormatter(Math.round(boat.getLootValue({ includeCaptain: false })))}</Text>
                                        </Box>
                                        <Box direction="row" gap="xsmall" align='center'>
                                            <IconImage data={CaptainTrait.getSpeedImageData()} scale={0.8} />
                                            <BreakdownDisplay
                                                breakdown={speedBreakdown}
                                                trigger={
                                                    <Text size="xsmall" style={{ textDecoration: 'underline dotted', textUnderlineOffset: '3px' }}>
                                                        {nFormatter(Math.round(speedBreakdown.value))}
                                                    </Text>
                                                }
                                            />
                                        </Box>
                                    </Box>
                                </Box>
                            </Box>
                            <Box border={{ side: 'right', color: 'grey-3', size: '1px' }} pad={{ horizontal: 'small' }} fill align="center" justify='center'>
                                {boat.captain &&
                                    <Box direction="row" gap="small" align="center">
                                        <Text size="medium">{String.fromCharCode(64 + boat.captain.index + 1)}</Text>
                                        <Box pad={{ vertical: 'xsmall' }} gap="xsmall">
                                            {
                                                boat.captain.traits.map((trait, tIndex) => (
                                                    <Box direction="row" key={tIndex} gap="xsmall" align="start">
                                                        <Box title={trait.bonus.bonus}>
                                                            <IconImage data={trait.getImageData()} scale={0.8} />
                                                        </Box>
                                                        <Text size="xsmall">{trait.getBonusText(false)}</Text>
                                                    </Box>
                                                ))
                                            }
                                        </Box>
                                    </Box>
                                }
                            </Box>
                            <Box border={{ side: 'right', color: 'grey-3', size: '1px' }} pad={{ horizontal: 'small' }} fill align="center" justify='center'>
                                {artifactFind && selectedPlayer ? (
                                    <ComponentAndLabel
                                        label={`Artifact Find (${selectedPlayer.playerName})`}
                                        labelSize="xsmall"
                                        component={
                                            <BreakdownDisplay
                                                breakdown={artifactFind}
                                                trigger={
                                                    <Text size="xsmall" style={{ textDecoration: 'underline dotted', textUnderlineOffset: '3px' }}>
                                                        {nFormatter(artifactFind.value, "MultiplierInfo")}x
                                                    </Text>
                                                }
                                            />
                                        }
                                    />
                                ) : (
                                    <Text size="xsmall">Artifact Find</Text>
                                )}
                            </Box>
                            <Box pad={{ horizontal: 'small', bottom: 'small' }} fill align="start" direction="row" gap="medium">
                                <TextAndLabel
                                    labelSize='xsmall'
                                    right={true}
                                    textSize="small"
                                    label="Ideal dist"
                                    textColor={(boat.assignIsland?.data.distance || 0) > boat.getSpeedValue({ starSignEquipped: starSignEquipped, silkRodeEquipped: silkRodeChip }) * (boat.minTravelTime / 60) ? 'accent-1' : ''}
                                    text={nFormatter(boat.getSpeedValue({ starSignEquipped: starSignEquipped, silkRodeEquipped: silkRodeChip }) * (boat.minTravelTime / 60))}
                                    tooltip={
                                        <Text>This is how far the ship travels in the Minimum Travel Time, you want to target islands that have less distance than this.</Text>
                                    }
                                />
                                <TextAndLabel
                                    labelSize='xsmall'
                                    right={true}
                                    textSize="small"
                                    label="Island Distance"
                                    text={nFormatter(boat.assignIsland?.data.distance || 0)}
                                />
                                {boat.assignIsland &&
                                    <ComponentAndLabel
                                        labelSize='xsmall'
                                        label="Time till arrival"
                                        component={
                                            <TimeDown size={TimeDisplaySize.XSmall} addSeconds={((boat.assignIsland.data.distance - boat.distanceTravelled) / boat.getSpeedValue({ starSignEquipped: starSignEquipped, silkRodeEquipped: silkRodeChip, islandBound: true })) * 3600} />
                                        }
                                    />
                                }
                            </Box>

                        </Grid>
                    </ShadowBox>
                    );
                })
            }
        </Box>
    )
}

function IslandDisplay() {
    const { theData } = useAppDataStore(useShallow(
        (state) => ({ theData: state.data.getData(), lastUpdated: state.lastUpdated })
    ));

    const sailing = theData.get("sailing") as SailingDomain;

    if (!sailing) {
        return null;
    }

    return (
        <Grid columns={{ size: 'small' }}>
            {
                sailing.islands.map((island, index) => (
                    <ShadowBox style={{ opacity: island.status == IslandStatus.Hidden ? 0.5 : 1 }} background={island.status == IslandStatus.Hidden ? "dark-2" : "dark-1"} margin={{ right: 'small', bottom: 'small' }} key={index} pad="small" justify='between'>
                        <Box margin={{ vertical: 'small' }}>
                            <Box direction="row" gap="xsmall">
                                <IconImage data={island.getImageData()} />
                                <Text>{island.data.name}</Text>
                                {!island.unlocked &&
                                    <TipDisplay
                                        size='small'
                                        heading={island.getUnlockText()}
                                        body=''
                                        direction={TipDirection.Down}
                                    >
                                        <Lock color='grey-2' size='16px' />
                                    </TipDisplay>
                                }
                            </Box>
                            <TextAndLabel margin={{ bottom: 'xsmall' }} labelSize='xsmall' textSize='12px' label="Distance" text={nFormatter(island.data.distance)} />
                            {
                                island.status == IslandStatus.Hidden &&
                                <TextAndLabel labelSize='xsmall' textSize='12px' label="Discover Req" text={`${nFormatter(island.discoverProgress)}/${nFormatter(island.data.unlockQty)}`} />
                            }
                        </Box>
                        <Box direction="row">
                            {
                                island.artifacts.map((artifact, aIndex) => (
                                    <Box
                                        key={aIndex}
                                        margin={{ right: 'small' }}
                                        border={
                                            artifact.status == ArtifactStatus.Verisimilitude ? { color: '#D200FF', side: 'all' } :
                                                artifact.status == ArtifactStatus.Transcendent ? { color: '#756a6a', side: 'all' } :
                                                    artifact.status == ArtifactStatus.Omnipotent ? { color: '#4ec4ff', side: 'all' } :
                                                        artifact.status == ArtifactStatus.Sovereign ? { color: '#7FFFD4', side: 'all' } :
                                                            artifact.status == ArtifactStatus.Eldritch ? { color: '#FFFFF0', side: 'all' } :
                                                                artifact.status == ArtifactStatus.Ancient ? { color: '#FFD700', side: 'all' } :
                                                                    undefined} style={{ opacity: artifact.status == ArtifactStatus.Unobtained ? 0.2 : 1 }}>
                                        <TipDisplay
                                            heading={`${artifact.data.name}${artifact.status == ArtifactStatus.Verisimilitude ? " (Verisimilitude)" :
                                                artifact.status == ArtifactStatus.Transcendent ? " (Transcendent)" :
                                                    artifact.status == ArtifactStatus.Omnipotent ? " (Omnipotent)" :
                                                        artifact.status == ArtifactStatus.Sovereign ? " (Sovereign)" :
                                                            artifact.status == ArtifactStatus.Eldritch ? " (Eldritch)" :
                                                                artifact.status == ArtifactStatus.Ancient ? " (Ancient)" :
                                                                    ""}`}
                                            body={<Text>{artifact.getBonusText()}</Text>}
                                        >
                                            <IconImage data={artifact.getImageData()} />
                                        </TipDisplay>
                                    </Box>
                                ))
                            }
                        </Box>
                    </ShadowBox>
                ))
            }
        </Grid>
    )
}

function Sailing() {
    const hydrated = useHydrated();
    const [activeTab, setActiveTab] = useState<string>("Overview");
    const [silkRodeChip, setSilkrode] = useState(false);
    const [starSignEquipped, setStarSignEquipped] = useState(false);

    const { theData } = useAppDataStore(useShallow(
        (state) => ({ theData: state.data.getData(), lastUpdated: state.lastUpdated })
    ));
    const sailing = theData.get("sailing") as SailingDomain;

    const starSignUnlocked = sailing?.starSignUnlocked ?? false;
    const starSignInfinity = sailing?.starSignInfinity ?? false;
    const isStarSignActive = starSignInfinity || starSignEquipped;

    if (!hydrated || !sailing) {
        return <Box>Loading</Box>
    }
    return (
        <Box>
            <Heading level="2" size="medium" style={{ fontWeight: 'normal' }}>Sailing</Heading>
            <Text size="xsmall">* This is a work in progress, there could some bugs and minor inaccuracies. THE UI ISN&apos;T FINAL!</Text>
            <Box direction="row" margin={{ top: 'small', bottom: 'small' }}>
                <ShadowBox>
                    <TextAndLabel
                        label="Boats"
                        text={sailing.boatsUnlocked.toString()}
                        margin={{ right: 'small' }}
                    />
                </ShadowBox>

                <TextAndLabel
                    label="Captains"
                    text={sailing.captainsUnlocked.toString()}
                    margin={{ right: 'small' }}
                />

                <TextAndLabel
                    label="Loot Pile Max"
                    text={sailing.maxChests.toString()}
                    margin={{ right: 'small' }}
                />
                <TextAndLabel
                    label="Minimum Travel Time"
                    text={`${sailing.boats.length > 0 ? Math.round(sailing.boats[0].minTravelTime) : 120} min`}
                    margin={{ right: 'small' }}
                />
                <BreakdownDisplay breakdown={sailing.captainExpMultiplierBreakdown} textSize="small" />
            </Box>
            <Box margin={{ bottom: 'medium' }} gap="small">
                <Text>Loot pile</Text>
                <Box direction="row" wrap>
                    {
                        sailing.loot.map((lootCount, index) => {
                            if (lootCount < 0) return null;

                            return (
                                <Box key={index} border={{ color: 'grey-1' }} background="accent-4" width={{ max: '100px', min: '100px' }} align="center">
                                    <Box direction="row" pad={{ vertical: 'small' }} align="center">
                                        <IconImage data={SailingDomain.getLootImageData(index)} scale={0.8} />
                                        <Text size="12px">{nFormatter(Math.floor(lootCount))}</Text>
                                    </Box>
                                </Box>
                            )
                        })
                    }
                </Box>
            </Box>
            <Box direction='row' gap="medium" wrap>
                {
                    starSignUnlocked &&
                    <Box direction='row' gap='xsmall'>
                        <CheckBox
                            checked={isStarSignActive}
                            label="C. Shanti Minor Equipped"
                            onChange={(event) => {
                                setStarSignEquipped(event.target.checked);
                                if (!event.target.checked) {
                                    setSilkrode(false);
                                }
                            }}
                            disabled={starSignInfinity}
                        />
                        <TipDisplay
                            heading="C. Shanti Minor"
                            size='medium'
                            maxWidth='medium'
                            body={
                                <Box>
                                    <Text size='small'>Looks like you unlocked the C. Shanti Minor star sign</Text>
                                    {
                                        starSignInfinity ?
                                            <Text margin={{ top: 'xsmall' }} size='small'>You always get the star sign bonus thanks to the Infinite Stars Rift bonus</Text>
                                            :
                                            <Text margin={{ top: 'xsmall' }} size='small'>To avoid character checking for a global page, use this checkbox to consider it equipped or not</Text>
                                    }
                                </Box>
                            }
                        >
                            <CircleInformation size="small" />
                        </TipDisplay>
                    </Box>
                }
                {
                    starSignUnlocked &&
                    <Box direction='row' gap='xsmall'>
                        <CheckBox
                            checked={silkRodeChip}
                            label="Silkrode Nanochip Equipped"
                            onChange={(event) => setSilkrode(event.target.checked)}
                            disabled={!isStarSignActive}
                        />
                        <TipDisplay
                            heading="Silkrode Nanochip"
                            size='medium'
                            maxWidth='medium'
                            body={
                                <Box>
                                    <Text size='small'>You can check this checkbox to get accurate values when equipping the Silkrode Nanochip in the Lab (double star sign bonus)</Text>
                                </Box>
                            }
                        >
                            <CircleInformation size="small" />
                        </TipDisplay>
                    </Box>
                }
            </Box>
            <Box margin={{ bottom: 'small' }}>
                <ContentTabs
                    options={["Overview", "Islands", "Artifacts", "Captains", "Boats"].map(tabName => ({ value: tabName, label: tabName }))}
                    value={activeTab}
                    onChange={setActiveTab}
                />
            </Box>
            {activeTab == "Overview" && <OverviewDisplay silkRodeChip={silkRodeChip} starSignEquipped={isStarSignActive} />}
            {activeTab == "Islands" && <IslandDisplay />}
            {activeTab == "Artifacts" && <ArtifactDisplay />}
            {activeTab == "Captains" && <CaptainsDisplay />}
            {activeTab == "Boats" && <ShipsDisplay silkRodeChip={silkRodeChip} starSignEquipped={isStarSignActive} />}
        </Box>
    )
}

export default Sailing;
