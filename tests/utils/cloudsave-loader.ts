/**
 * Cloudsave Loader for Live Game Testing
 * 
 * Adapted from existing test infrastructure to load static save data
 * for setting up domain objects that we'll test against live game data.
 */

import fs from 'fs';
import path from 'path';
import { Cloudsave } from '../../data/domain/cloudsave';
import { buildSnapshot, type AccountSnapshot } from '../../data/domain/idleonData';
import { getSharedStaticRepositories } from '../../data/domain/repositories';
import { normalizeCompanionStates } from '../../data/domain/companions/companionState';
import { guardAndFreeze } from './readonly-game-data';
const accountDataset = require('../helpers/account-dataset.cjs') as {
  resolveTestSavePath(saveName: string): string;
};

// Each Jest runtime owns its prepared accounts. Grouped suites share this module.
const preparedSnapshotBySavePath = new Map<string, AccountSnapshot>();

// Mock localStorage for Node.js environment
if (typeof global !== 'undefined' && !global.localStorage) {
  const localStorageMock = {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn(),
    clear: jest.fn(),
  };
  global.localStorage = localStorageMock as any;
}

const loadTestSaveFromPath = (savePath: string): Cloudsave => {
  if (!fs.existsSync(savePath)) {
    throw new Error(`Test save file not found: ${savePath}. Place save files in tests/fixtures/saves/`);
  }
  const saveData = JSON.parse(fs.readFileSync(savePath, 'utf8'));
  return Cloudsave.fromJSON(saveData);
};

export const loadTestSave = (saveName: string): Cloudsave =>
  loadTestSaveFromPath(accountDataset.resolveTestSavePath(saveName));

export const loadAccountSnapshotFromSave = (saveName: string): AccountSnapshot => {
  const savePath = path.resolve(accountDataset.resolveTestSavePath(saveName));
  const cachedSnapshot = preparedSnapshotBySavePath.get(savePath);
  if (cachedSnapshot) {
    return cachedSnapshot;
  }

  const cloudSave = loadTestSaveFromPath(savePath);
  const charNames = cloudSave.get("playerNames");
  const serverVars = cloudSave.get("servervars");
  const companions = normalizeCompanionStates(cloudSave.get("companions"));

  const snapshot = buildSnapshot(cloudSave, {
    charNames,
    companions,
    serverVars,
    isStatic: true,
    companionOverrides: [],
    failOnStepError: true,
    guardMode: true,
  }, getSharedStaticRepositories());

  const gameData = snapshot.getData();
  validateGameDataStructure(gameData);
  guardAndFreeze(gameData);
  preparedSnapshotBySavePath.set(savePath, snapshot);
  return snapshot;
};

export const loadGameDataFromSave = (saveName: string): Map<string, any> => {
  return loadAccountSnapshotFromSave(saveName).getData();
};

export const validateGameDataStructure = (gameData: Map<string, any>): void => {
  const requiredKeys = ['players', 'achievements', 'cooking'];
  
  requiredKeys.forEach(key => {
    if (!gameData.has(key)) {
      throw new Error(`Game data missing required key: ${key}`);
    }
  });
  
  const cooking = gameData.get('cooking');
  if (cooking && (!cooking.meals || !cooking.kitchens)) {
    throw new Error('Cooking data structure invalid - missing meals or kitchens');
  }
};
