"use client"

import {
    Box,
    Text,
    Heading,
    Grid,
    CheckBox,
    Button
} from "grommet"
import { ChangeEvent, useCallback, useState } from 'react';
import ShadowBox from "../../../components/base/ShadowBox";
import IconImage from "../../../components/base/IconImage";
import { Companion } from "../../../data/domain/companions";
import { writeScopedCompanions } from "../../../data/firebase/accounts";
import TipDisplay, { TipDirection } from "../../../components/base/TipDisplay";
import { CircleInformation } from "grommet-icons";
import { useAppDataStore } from "../../../lib/providers/appDataStoreProvider";
import { useShallow } from "zustand/react/shallow";

const CompanionBox = ({ companion, editable = false, setOwned }: { companion: Companion, editable: boolean, setOwned: (companion: Companion, owned: boolean) => void }) => {
    const handleChecked = useCallback((changeEvent: ChangeEvent<HTMLInputElement>): void => {
        // You can't uncheck an owned companion.
        if (companion.real) {
            return;
        }

        setOwned(companion, changeEvent.target.checked);
    }, [companion, setOwned]);

    return (
        <ShadowBox background="dark-1" style={{ opacity: companion.owned ? 1 : 0.5 }} gap="small" pad="medium">
            <Box direction="row" gap="small" align="center">
                <CheckBox
                    disabled={companion.real ? true : !editable}
                    checked={companion.owned}
                    onChange={handleChecked}
                />
                <IconImage data={companion.imageData} />
                <Text>{companion.name}</Text>
            </Box>
            <Text>{companion.getBonus()}</Text>
            {companion.owned && companion.level === 2 && companion.data.desc2 && <Text>Level 2: {companion.data.desc2.replace(/{/g, "+")}</Text>}
        </ShadowBox>
    )
}


const cloneCompanion = (companion: Companion): Companion => {
    const copy = new Companion(companion.id, companion.name, companion.data, companion.imageData);
    copy.owned = companion.owned;
    copy.real = companion.real;
    copy.level = companion.level;
    copy.bonusTokenActive = companion.bonusTokenActive;
    return copy;
};


function CompanionDisplay() {
    const [allowEditing, setAllowEditing] = useState<boolean>(false);
    const [draftCompanions, setDraftCompanions] = useState<Companion[] | null>(null);
    const { theData, rebuildSnapshot } = useAppDataStore(useShallow(
        (state) => ({
            theData: state.data.getData(),
            lastUpdated: state.lastUpdated,
            rebuildSnapshot: state.rebuildSnapshot,
        })
    ));

    const companions = theData.get("companions") as Companion[] | undefined;
    const displayedCompanions = allowEditing && draftCompanions ? draftCompanions : companions;

    const setOwned = (target: Companion, owned: boolean) => {
        if (target.real) {
            return;
        }

        setDraftCompanions((previous) => {
            const source = previous ?? companions ?? [];
            return source.map((companion) => {
                if (companion.id !== target.id) {
                    return companion;
                }
                const next = cloneCompanion(companion);
                next.owned = owned;
                if (owned) {
                    next.level = 2;
                }
                return next;
            });
        });
    }

    const editCompanions = () => {
        if (!companions) {
            return;
        }
        setDraftCompanions(companions.map(cloneCompanion));
        setAllowEditing(true);
    }

    const saveEdits = () => {
        const editedCompanions = draftCompanions ?? companions;
        setAllowEditing(false);
        setDraftCompanions(null);

        if (editedCompanions) {
            writeScopedCompanions(JSON.stringify(editedCompanions));
            rebuildSnapshot();
        }
    }

    if (!displayedCompanions) {
        return null;
    }

    return (
        <Box gap="medium">
            <Heading level="2" size="medium" style={{ fontWeight: 'normal' }}>Companions</Heading>
            <Box width="medium" direction="row" gap="small">
                {!allowEditing && <Button style={{ color: "white" }} primary color="brand" label="Edit Companions" onClick={() => editCompanions()} />}
                {allowEditing && <Button style={{ color: "white" }} primary color="brand" label="Save edits" onClick={() => saveEdits()} />}
                {allowEditing && <Button style={{ color: "white" }} primary color="brand" label="Enable all" onClick={() => {
                    setDraftCompanions((previous) => {
                        const source = previous ?? companions ?? [];
                        return source.map((companion) => {
                            if (companion.data.desc === 'Not officially in the game and may never be') {
                                return companion;
                            }
                            const next = cloneCompanion(companion);
                            if (!next.real) {
                                next.owned = true;
                            }
                            // Set all companions to level 2 regardless of whether they are owned or not.
                            next.level = 2;
                            return next;
                        });
                    });
                }} />}
                <TipDisplay
                    body={<Box gap="xsmall">
                        <Text size="small">Want to experiment with how your account will look with certain companions?</Text>
                        <Text></Text>
                        <Text size="small">Click 'Edit Companions' and tick the checkboxes to unlock a companion at Level 2.</Text>
                        <Text></Text>
                        <Text size="small">Use 'Enable all' to enable every listed companion that you don't own.</Text>
                        <Text></Text>
                        <Text size="small">Click 'Save edits' to apply the companion changes immediately.</Text>
                        <Text size="small">You can edit again to turn them off at any time. (You can't deactivate owned companions.)</Text>
                    </Box>}
                    size="medium"
                    heading='Companion Editing'
                    maxWidth='large'
                    direction={TipDirection.Down}
                >
                    <CircleInformation size="small" />
                </TipDisplay>
            </Box>
            <Grid columns={{ size: 'auto', count: 4 }} gap="medium">
                {
                    displayedCompanions
                        .filter((companion) => companion.data.desc !== 'Not officially in the game and may never be')
                        .map((companion, index) =>
                            <CompanionBox key={index} companion={companion} editable={allowEditing} setOwned={setOwned} />
                        )
                }
            </Grid>
        </Box>
    )
}

export default CompanionDisplay;
