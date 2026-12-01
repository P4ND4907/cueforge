import { describe, expect, it } from 'vitest';
import {
  buildAutoSwitchPlan,
  buildGameSwitchPack,
  buildGameSwitchProfile,
  renderGameSwitchProfile,
  simgotEm6lCorrection
} from './gameSwitchPack.js';

function filterLines(apoText) {
  return apoText.split('\n').filter((line) => line.startsWith('Filter '));
}

describe('game switch pack', () => {
  it('keeps the EM6L base correction identical to the proven AutoEq set', () => {
    expect(simgotEm6lCorrection.preampDb).toBe(-1.9);
    expect(simgotEm6lCorrection.filters).toHaveLength(10);
    const text = renderGameSwitchProfile({ layerId: 'default' });
    expect(text).toContain('Preamp: -1.9 dB');
    expect(filterLines(text)).toHaveLength(10);
    expect(filterLines(text)[0]).toBe('Filter 1: ON LSC Fc 105 Hz Gain 0.5 dB Q 0.70');
    expect(filterLines(text)[9]).toBe('Filter 10: ON PK Fc 1399 Hz Gain -0.4 dB Q 3.64');
  });

  it('stacks the Warzone layer on the correction with the proven total preamp', () => {
    const profile = buildGameSwitchProfile({ layerId: 'warzone' });
    expect(profile.preampDb).toBe(-4.4);
    expect(profile.filters).toHaveLength(14);
    const text = renderGameSwitchProfile({ layerId: 'warzone' });
    expect(filterLines(text)[13]).toBe('Filter 14: ON PK Fc 6500 Hz Gain 1.0 dB Q 2.00');
  });

  it('stacks the Tarkov and Minecraft layers with their proven shapes', () => {
    const tarkov = buildGameSwitchProfile({ layerId: 'tarkov' });
    expect(tarkov.preampDb).toBe(-3.9);
    expect(tarkov.filters).toHaveLength(14);
    expect(tarkov.filters[13]).toEqual({ type: 'HSC', fc: 9000, gainDb: -2.0, q: 0.7 });

    const minecraft = buildGameSwitchProfile({ layerId: 'minecraft' });
    expect(minecraft.preampDb).toBe(-3.9);
    expect(minecraft.filters).toHaveLength(12);
  });

  it('falls back to the default layer for unknown layer ids', () => {
    const profile = buildGameSwitchProfile({ layerId: 'not-a-game' });
    expect(profile.layerId).toBe('default');
    expect(profile.filters).toHaveLength(10);
  });

  it('builds an auto-switch plan with priority order, fallback, and one-time backup', () => {
    const plan = buildAutoSwitchPlan();
    expect(plan.deviceId).toBe('simgot-em6l');
    expect(plan.fallbackProfileId).toBe('default');
    expect(plan.pollSeconds).toBe(2);
    expect(plan.backup.mode).toBe('once');
    expect(plan.rules.map((rule) => rule.profileId)).toEqual(['tarkov', 'warzone', 'minecraft']);
    const minecraft = plan.rules.find((rule) => rule.profileId === 'minecraft');
    expect(minecraft.commandLineProcesses).toEqual(['javaw.exe', 'java.exe']);
    expect(minecraft.commandLineContains).toEqual(['minecraft']);
    const warzone = plan.rules.find((rule) => rule.profileId === 'warzone');
    expect(warzone.processes).toEqual(['cod.exe']);
  });

  it('builds a complete pack with one rendered profile per layer', () => {
    const pack = buildGameSwitchPack();
    expect(pack.device.id).toBe('simgot-em6l');
    expect(Object.keys(pack.profiles).sort()).toEqual(['default', 'minecraft', 'tarkov', 'warzone']);
    expect(pack.plan.rules).toHaveLength(3);
    for (const text of Object.values(pack.profiles)) {
      expect(text).toContain('CueForge Game Switch Pack');
      expect(text).toContain('Preamp:');
    }
  });
});
