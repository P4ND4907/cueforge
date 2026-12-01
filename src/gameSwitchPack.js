// Game Switch Pack: measured device correction + per-game layers, rendered as
// Equalizer APO profiles plus an auto-switch plan a companion runner can execute.
//
// Why this exists: CueForge could already detect a running game
// (src/deviceProfiles.js) and export a single APO config by hand
// (buildApoConfigFromFilters in src/audioData.js), but the chain stopped at
// manual paste. This module closes the loop the safe way, per the Q-010 rules:
// the pack is data, not a silent write. A runner (today: a PowerShell hub
// script on the player's PC) applies profiles explicitly, backs up the
// existing APO config once, and can always fall back to the default profile.
//
// First device pack: Linsoul SIMGOT EM6L Phoenix (1DD+4BA). The base
// correction is the AutoEq parametric set from the crinacle 711 measurement
// against the Harman in-ear target, proven live on the owner's rig.
// Game layers and preamps are the exact values already shipped and played
// with in the standalone tuning hub; do not retune them here without a
// matching hub change and a real-match A/B.

import { buildApoConfigFromFilters } from './audioData.js';

export const GAME_SWITCH_PACK_VERSION = 1;

export const simgotEm6lCorrection = {
  deviceId: 'simgot-em6l',
  label: 'Linsoul SIMGOT EM6L Phoenix',
  kind: 'IEM (1DD+4BA)',
  source: 'AutoEq parametric EQ, crinacle 711 measurement, Harman in-ear target',
  preampDb: -1.9,
  filters: [
    { type: 'LSC', fc: 105, gainDb: 0.5, q: 0.7 },
    { type: 'PK', fc: 176, gainDb: -2.5, q: 0.73 },
    { type: 'PK', fc: 839, gainDb: 2.1, q: 1.27 },
    { type: 'PK', fc: 8479, gainDb: 1.8, q: 2.59 },
    { type: 'PK', fc: 5586, gainDb: 1.6, q: 4.29 },
    { type: 'HSC', fc: 10000, gainDb: -1.8, q: 0.7 },
    { type: 'PK', fc: 3212, gainDb: -0.8, q: 2.7 },
    { type: 'PK', fc: 2167, gainDb: 0.8, q: 2.93 },
    { type: 'PK', fc: 37, gainDb: -0.2, q: 2.16 },
    { type: 'PK', fc: 1399, gainDb: -0.4, q: 3.64 }
  ]
};

// Game layers stack on top of the device correction. preampDb is the TOTAL
// preamp for the combined profile (correction preamp plus layer headroom),
// matching the proven hub values exactly.
export const gameSwitchLayers = [
  {
    id: 'default',
    label: 'Default (desktop / music / everything else)',
    intent: 'Base correction only - the device as measured, matched to target.',
    preampDb: -1.9,
    filters: [],
    detect: null
  },
  {
    id: 'warzone',
    label: 'Warzone (MW4) - competitive',
    intent: 'Rumble cut, mud cut, footstep presence lift, detail lift.',
    preampDb: -4.4,
    filters: [
      { type: 'LSC', fc: 120, gainDb: -3.0, q: 0.7 },
      { type: 'PK', fc: 300, gainDb: -1.5, q: 1.0 },
      { type: 'PK', fc: 2800, gainDb: 2.5, q: 1.2 },
      { type: 'PK', fc: 6500, gainDb: 1.0, q: 2.0 }
    ],
    detect: {
      processes: ['cod.exe'],
      commandLineContains: [],
      priority: 20
    }
  },
  {
    id: 'tarkov',
    label: 'Escape from Tarkov - extraction',
    intent: 'Gunshot body cut, footstep/gear lift, cue detail, top-end tamer for long raids.',
    preampDb: -3.9,
    filters: [
      { type: 'LSC', fc: 110, gainDb: -3.5, q: 0.7 },
      { type: 'PK', fc: 2200, gainDb: 2.0, q: 1.1 },
      { type: 'PK', fc: 4200, gainDb: 1.5, q: 1.6 },
      { type: 'HSC', fc: 9000, gainDb: -2.0, q: 0.7 }
    ],
    detect: {
      processes: ['EscapeFromTarkov.exe'],
      commandLineContains: [],
      priority: 30
    }
  },
  {
    id: 'minecraft',
    label: 'Minecraft - comfort / long sessions',
    intent: 'Gentle warmth, softened top. No competitive cuts.',
    preampDb: -3.9,
    filters: [
      { type: 'LSC', fc: 105, gainDb: 2.0, q: 0.7 },
      { type: 'HSC', fc: 10000, gainDb: -1.0, q: 0.7 }
    ],
    detect: {
      // Java editions run inside javaw/java; match on the command line so a
      // random Java app never triggers the profile. Bedrock is its own exe.
      processes: ['Minecraft.Windows.exe'],
      commandLineContains: ['minecraft'],
      commandLineProcesses: ['javaw.exe', 'java.exe'],
      priority: 10
    }
  }
];

export function getGameSwitchLayer(layerId = 'default') {
  return gameSwitchLayers.find((layer) => layer.id === layerId) || gameSwitchLayers[0];
}

export function buildGameSwitchProfile({ correction = simgotEm6lCorrection, layerId = 'default' } = {}) {
  const layer = getGameSwitchLayer(layerId);
  return {
    name: `CueForge ${correction.label} - ${layer.label}`,
    deviceId: correction.deviceId,
    layerId: layer.id,
    intent: layer.intent,
    correctionSource: correction.source,
    preampDb: layer.preampDb,
    filters: [...correction.filters, ...layer.filters]
  };
}

export function renderGameSwitchProfile(options = {}) {
  const profile = buildGameSwitchProfile(options);
  const header = [
    `# CueForge Game Switch Pack v${GAME_SWITCH_PACK_VERSION}`,
    `# Profile: ${profile.name}`,
    `# Intent: ${profile.intent}`,
    `# Base correction: ${profile.correctionSource}`
  ];
  return [...header, buildApoConfigFromFilters(profile)].join('\n');
}

// The auto-switch plan is the contract between CueForge and any runner.
// Rules are evaluated highest priority first; the first match wins; when
// nothing matches, the fallback profile applies. The runner must back up the
// existing APO config once before its first write and must never write
// anywhere except the declared target file.
export function buildAutoSwitchPlan({ correction = simgotEm6lCorrection } = {}) {
  const rules = gameSwitchLayers
    .filter((layer) => layer.detect)
    .map((layer) => ({
      profileId: layer.id,
      label: layer.label,
      processes: layer.detect.processes,
      commandLineProcesses: layer.detect.commandLineProcesses || [],
      commandLineContains: layer.detect.commandLineContains,
      priority: layer.detect.priority
    }))
    .sort((a, b) => b.priority - a.priority);

  return {
    packVersion: GAME_SWITCH_PACK_VERSION,
    deviceId: correction.deviceId,
    deviceLabel: correction.label,
    target: {
      app: 'Equalizer APO',
      file: 'config.txt',
      installDirHint: 'C:\\Program Files\\EqualizerAPO\\config'
    },
    pollSeconds: 2,
    fallbackProfileId: 'default',
    backup: {
      mode: 'once',
      backupFileName: 'config.txt.cueforge-backup',
      note: 'Copy the existing config.txt to the backup name before the first write; never overwrite an existing backup.'
    },
    safety: [
      'Explicit apply only: the runner writes config.txt, nothing else.',
      'Reversible: restoring the backup returns the exact previous APO state.',
      'No driver installs, no Windows routing changes, no silent extra writes.'
    ],
    rules
  };
}

export function buildGameSwitchPack({ correction = simgotEm6lCorrection } = {}) {
  const profiles = {};
  for (const layer of gameSwitchLayers) {
    profiles[layer.id] = renderGameSwitchProfile({ correction, layerId: layer.id });
  }
  return {
    packVersion: GAME_SWITCH_PACK_VERSION,
    device: {
      id: correction.deviceId,
      label: correction.label,
      kind: correction.kind,
      correctionSource: correction.source
    },
    profiles,
    plan: buildAutoSwitchPlan({ correction })
  };
}
