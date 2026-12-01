# Game Switch Pack

Status: v1, first device pack (SIMGOT EM6L). Code: `src/gameSwitchPack.js`.
Tests: `src/gameSwitchPack.test.js`. Generator: `tools/Generate-GameSwitchPack.mjs`.

## What it is

A Game Switch Pack turns two things CueForge already had — a measured device
correction and per-game EQ intent — into files a player can actually run:

1. One Equalizer APO profile per game layer (device correction + game layer,
   rendered through the existing `buildApoConfigFromFilters`).
2. An auto-switch plan (`auto-switch-plan.json`): ordered process-detection
   rules with priorities, a fallback profile, a poll interval, and the backup
   contract a runner must honor before it writes anything.

This is the concrete first step toward the Q-010 native apply/backup/undo
design: the pack is explicit data with a safety contract, not a silent write.

## First pack: Linsoul SIMGOT EM6L Phoenix

- Base correction: AutoEq parametric set, crinacle 711 measurement, Harman
  in-ear target. Preamp -1.9 dB, 10 filters.
- Layers (total preamps include layer headroom; values are the exact ones
  already proven in the standalone tuning hub on the owner's rig):
  - `default` — correction only. Preamp -1.9 dB.
  - `warzone` — rumble/mud cut, footstep presence lift. Preamp -4.4 dB, +4 filters. Detects `cod.exe`.
  - `tarkov` — gunshot body cut, cue detail, top-end tamer. Preamp -3.9 dB, +4 filters. Detects `EscapeFromTarkov.exe`.
  - `minecraft` — warmth, softened top, no competitive cuts. Preamp -3.9 dB, +2 filters. Detects `Minecraft.Windows.exe`, or `javaw.exe`/`java.exe` with `minecraft` in the command line.
- Priority: Tarkov > Warzone > Minecraft > default fallback. Poll: 2 seconds.

## Runner contract

Any runner consuming the plan (today a PowerShell hub script; later the
native helper) must:

- Write only the declared target (Equalizer APO `config.txt`).
- Back up the existing `config.txt` once (`config.txt.cueforge-backup`)
  before the first write, and never overwrite an existing backup.
- Apply the fallback profile when no rule matches.
- Never install drivers, change Windows routing, or write anywhere else.

## Generate the files

```text
node tools/Generate-GameSwitchPack.mjs [--output-dir <dir>]
```

Writes `<profile>.txt` per layer, `auto-switch-plan.json`, and `pack.json`
to the output dir (default `<repo>/game-switch-pack`).

## Adding a device or a game

- New device: add a correction object (measured filters + source) and pass it
  to `buildGameSwitchPack({ correction })`. Unmeasured devices do not get a
  pack; use the genre-profile starter flow instead.
- New game: add a layer with its filters, total preamp, and detect block.
  Every layer needs a real-match A/B before its values are called proven.
