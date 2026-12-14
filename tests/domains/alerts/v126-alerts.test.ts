import { AlertType, deriveResetLedger, evaluateAlerts } from '../../../data/domain/alerts';
import { DailyGifts } from '../../../data/domain/dailyGifts';
import { Item } from '../../../data/domain/items';
import { Menagerie } from '../../../data/domain/menagerie';
import { Storage } from '../../../data/domain/storage';
import { CelestialSkulls, Deathnote } from '../../../data/domain/world-3/construction/deathnote';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';

describe('v1.26 Alerts, Spendable Storage, and Reset Ledger', () => {
  it('flips Daily Gifts reset ledger across the 08:00 UTC boundary', () => {
    const gameData = loadGameDataFromSave('latest');
    const dailyGifts = gameData.get('dailyGifts') as DailyGifts;
    expect(dailyGifts.savedGlobalTime).toBeGreaterThan(1_700_000_000);
    const atSave = dailyGifts.getCalendarState(dailyGifts.savedGlobalTime);
    expect(atSave.claimedToday).toBe(true);
    // Reset deadline must fall on 08:00 UTC (28800 seconds past midnight UTC).
    expect(atSave.nextResetAtSeconds % 86400).toBe(28800);

    // Just before next 08:00 UTC reset stays done; at exactly 08:00 UTC flips to pending for the new day.
    const beforeReset = deriveResetLedger(gameData, atSave.nextResetAtSeconds - 1)
      .find(item => item.id === 'reset.daily.daily-gifts');
    const atReset = deriveResetLedger(gameData, atSave.nextResetAtSeconds)
      .find(item => item.id === 'reset.daily.daily-gifts');

    expect(beforeReset).toMatchObject({
      cadence: 'daily',
      world: 'Account',
      status: 'done',
      resetAtSeconds: atSave.nextResetAtSeconds,
      isGlobalSchedule: true,
      targetRoute: '/account/daily-gifts',
    });
    expect(atReset).toMatchObject({
      cadence: 'daily',
      world: 'Account',
      status: 'pending',
      statusLabel: 'Gift available',
      resetAtSeconds: atSave.nextResetAtSeconds + 86400,
      isGlobalSchedule: true,
      targetRoute: '/account/daily-gifts',
    });
  });

  it('computes spendable stock from chest plus one character bag without refinery or multi-bag sums', () => {
    const storage = new Storage('storage');
    const makeItem = (name: string, count: number) => {
      const item = Item.emptyItem(name);
      item.count = count;
      return item;
    };
    storage.chest = [makeItem('Ore1', 12_000_000), makeItem('Ore2', 29_800)];
    storage.playerStorage = [
      [makeItem('Ore1', 500), makeItem('Ore2', 600)],
      [makeItem('Ore1', 300)],
    ];
    storage.refinery = [{ name: 'Ore1', quantity: 9_000 }] as any;

    expect(storage.getSpendableAmount('Ore1', false)).toBe(12_000_500);
    expect(storage.getSpendableAmount('Ore1', true)).toBe(2_000_500);
    expect(storage.getSpendableAmount('Ore1', true, 1)).toBe(2_000_300);
    // Items below 10M in chest do not have a greenstack to maintain and must stay fully spendable.
    expect(storage.getSpendableAmount('Ore2', false)).toBe(30_400);
    expect(storage.getSpendableAmount('Ore2', true)).toBe(30_400);
  });

  it('emits actionable v1.26 alerts with direct target routes', () => {
    const gameData = loadGameDataFromSave('latest');

    // Regular save has affordable Resource Fund entries even with 10M Greenstack reserves.
    const regularAlerts = evaluateAlerts(gameData);
    const resourceFundAlert = regularAlerts.allAlerts.find(alert => alert.type === AlertType.ResourceFundAffordable);
    expect(resourceFundAlert).toBeDefined();
    expect(resourceFundAlert?.targetRoute).toBe('/world-1/resource-fund');
    expect(resourceFundAlert?.count).toBeGreaterThan(0);

    // Clone the domain map with an unopened Daily Gift box and ready Celestial Skull claim.
    const simulatedData = new Map(gameData);
    const simDailyGifts = new DailyGifts('dailyGifts');
    simDailyGifts.unopenedGifts = [{ setIndex: 0, boxTier: 0, rolls: 1 }];
    simulatedData.set('dailyGifts', simDailyGifts);

    const origDeathnote = gameData.get('deathnote') as Deathnote;
    const simDeathnote = new Deathnote('deathnote');
    const simCelestial = new CelestialSkulls();
    simCelestial.unlocked = true;
    simCelestial.claimedSkulls = origDeathnote.celestialSkulls.claimedSkulls;
    simCelestial.mobOrder = [...origDeathnote.celestialSkulls.mobOrder];
    simCelestial.targetMobInfo = origDeathnote.celestialSkulls.targetMobInfo;
    simCelestial.tasks = origDeathnote.celestialSkulls.tasks.map(task => ({ ...task, completed: true }));
    simDeathnote.celestialSkulls = simCelestial;
    simulatedData.set('deathnote', simDeathnote);

    const simulated = evaluateAlerts(simulatedData);
    const dailyAlert = simulated.allAlerts.find(alert => alert.type === AlertType.DailyGiftsUnopened);
    const celestialAlert = simulated.allAlerts.find(alert => alert.type === AlertType.CelestialSkullReady);

    expect(dailyAlert).toMatchObject({
      targetRoute: '/account/daily-gifts',
      count: 1,
    });
    expect(celestialAlert).toMatchObject({
      world: 'W4',
      targetRoute: '/world-4/rift?tab=celestial-skulls',
    });

    const menagerie = gameData.get('menagerie') as Menagerie;
    expect(menagerie.missions[33]?.getImageData().location).toBe('MenaIconY34');

    const menagerieResourcesAlert = regularAlerts.allAlerts.find(
      alert => alert.type === AlertType.MenagerieUnplacedResources,
    );
    if (menagerieResourcesAlert) {
      expect(menagerieResourcesAlert.icon?.location).toBe('MenaShell1');
    }
  });
});
