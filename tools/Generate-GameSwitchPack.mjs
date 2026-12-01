#!/usr/bin/env node
// Generates the Game Switch Pack files (APO profiles + auto-switch plan) from
// src/gameSwitchPack.js so a companion runner on the player's PC always runs
// the exact values the app ships and the tests prove.
//
// Usage:
//   node tools/Generate-GameSwitchPack.mjs [--output-dir <dir>]
// Default output dir: <repo>/game-switch-pack
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildGameSwitchPack } from '../src/gameSwitchPack.js';

const rootDir = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const args = process.argv.slice(2);
const outputFlagIndex = args.indexOf('--output-dir');
const outputDir = outputFlagIndex >= 0 && args[outputFlagIndex + 1]
  ? path.resolve(args[outputFlagIndex + 1])
  : path.join(rootDir, 'game-switch-pack');

const pack = buildGameSwitchPack();
mkdirSync(outputDir, { recursive: true });

for (const [profileId, apoText] of Object.entries(pack.profiles)) {
  writeFileSync(path.join(outputDir, `${profileId}.txt`), `${apoText}\n`, 'utf8');
}
writeFileSync(path.join(outputDir, 'auto-switch-plan.json'), `${JSON.stringify(pack.plan, null, 2)}\n`, 'utf8');
writeFileSync(path.join(outputDir, 'pack.json'), `${JSON.stringify({
  packVersion: pack.packVersion,
  device: pack.device,
  profiles: Object.keys(pack.profiles)
}, null, 2)}\n`, 'utf8');

console.log(`Game Switch Pack v${pack.packVersion} for ${pack.device.label} written to ${outputDir}`);
console.log(`Profiles: ${Object.keys(pack.profiles).join(', ')}`);
console.log(`Rules: ${pack.plan.rules.map((rule) => `${rule.profileId} (priority ${rule.priority})`).join(' > ')} > fallback ${pack.plan.fallbackProfileId}`);
