# Voiceover assets (`public/voiceover/<slug>/`)

Build-time output of the project simulation engine's TTS pipeline
(`scripts/generate-voiceover.mjs`, Wave A primitive A2). One directory per
project (`<slug>` matches `data/projects/<slug>.json`), each containing:

- `<milestone-id>.mp3` — one audio clip per entry in the project's
  `history[]`. Model: `tts-1-hd`. Format: MP3.
- `<milestone-id>.vtt` — single-cue WebVTT caption that spans the full clip
  and carries the milestone's `summary` verbatim.
- `manifest.json` — ordered array of entries describing each clip. Consumed
  at runtime by the narration component (issue #79, A4).

## How to regenerate

```bash
export OPENAI_API_KEY=sk-...
pnpm voiceover --project navan-rail
# optional voice override (default: alloy)
pnpm voiceover --project navan-rail --voice nova
```

The script is **idempotent**: each entry's `sourceHash` is
`sha256(summary + voiceId + model)`. Re-running with unchanged inputs makes
zero API calls. Edit a milestone's `summary` (or pass a different `--voice`)
and only the affected clips will regenerate.

If `process.env.CI` is set, the script exits 0 immediately and consumes no
credits. The committed mp3 / vtt / manifest files are the canonical assets.

## `manifest.json` schema

A `manifest.json` is a JSON array. Each element is:

```json
{
  "milestoneId": "milestone-2026-epr",
  "mp3Path": "/voiceover/navan-rail/milestone-2026-epr.mp3",
  "vttPath": "/voiceover/navan-rail/milestone-2026-epr.vtt",
  "durationSec": 27.456,
  "voiceId": "alloy",
  "model": "tts-1-hd",
  "sourceHash": "5d9e...c1f0"
}
```

Field contract (stable; A4 may rely on every field):

| Field         | Type     | Description |
| ------------- | -------- | --- |
| `milestoneId` | `string` | Stable id matching `project.history[].id` in `data/projects/<slug>.json`. |
| `mp3Path`     | `string` | Absolute, web-rooted path to the mp3, suitable for `<audio src=...>`. Always begins with `/voiceover/`. |
| `vttPath`     | `string` | Absolute, web-rooted path to the WebVTT caption file. |
| `durationSec` | `number` | Clip duration in seconds, rounded to 3 decimals. Derived from the mp3 stream itself. |
| `voiceId`     | `string` | OpenAI voice id used to render the clip (`alloy`, `echo`, `fable`, `onyx`, `nova`, `shimmer`). |
| `model`       | `string` | OpenAI TTS model id (currently always `tts-1-hd`). |
| `sourceHash`  | `string` | `sha256(milestone.summary + voiceId + model)` — used purely for build-time idempotency. Runtime code does not need to inspect this. |

The array order matches the order of `project.history[]` at generation time;
runtime consumers should index by `milestoneId`, not array position, because
later milestone insertions can shift positions while leaving ids stable.

## VTT format

Each `.vtt` file is a single cue spanning the full clip:

```
WEBVTT

00:00:00.000 --> 00:00:27.456
<milestone.summary text, single-line>
```

This is deliberately minimal: the runtime renders the whole summary at once
under the audio, not word-synchronised subtitles. If A4 ever needs
word-level timing, the pipeline would need to switch to a model that emits
timestamps (e.g. `gpt-4o-mini-tts` with `response_format: "verbose_json"` or
a forced-aligner pass) — out of scope for A2.
