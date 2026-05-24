/**
 * Wave A / primitive A2 of the reusable project simulation engine.
 *
 * Build-time TTS pipeline. For a given `data/projects/<slug>.json`, generates
 * one mp3 + VTT pair per milestone in `history[]`, plus a manifest.json that
 * the runtime (issue #79 / A4) reads to play narration.
 *
 * Provider: OpenAI Speech-to-Speech (`tts-1-hd`). OpenRouter (used elsewhere
 * in this repo for chat) does not proxy TTS, so this script calls OpenAI
 * directly via fetch. No `openai` SDK dependency added.
 *
 * Output: public/voiceover/<slug>/
 *   <milestone-id>.mp3   audio
 *   <milestone-id>.vtt   single-cue caption spanning the full duration
 *   manifest.json        ordered array; one entry per milestone (see README)
 *
 * Idempotency: every milestone's `summary + voiceId + model` is sha256'd. On
 * re-run, milestones whose hash matches the existing manifest entry are
 * skipped — zero API calls. Change the summary, voice, or model and the next
 * run regenerates only the affected milestones.
 *
 * CI safety: if `process.env.CI` is set, the script logs and exits 0 without
 * calling OpenAI. Audio assets are committed; CI should never burn credits.
 *
 * Usage:
 *   pnpm voiceover --project navan-rail
 *   pnpm voiceover --project navan-rail --voice nova
 *
 * Env:
 *   OPENAI_API_KEY  required (fail-fast if missing)
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, "..");

const TTS_MODEL = "tts-1-hd";
const TTS_ENDPOINT = "https://api.openai.com/v1/audio/speech";
const TTS_FORMAT = "mp3";
const DEFAULT_VOICE = "alloy";
const VALID_VOICES = new Set([
  "alloy",
  "echo",
  "fable",
  "onyx",
  "nova",
  "shimmer",
]);

/** Read CLI args of the form `--key value` and `--flag`. */
function parseArgs(argv) {
  const out = {};
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith("--")) {
      out[key] = next;
      i++;
    } else {
      out[key] = true;
    }
  }
  return out;
}

function sha256(s) {
  return crypto.createHash("sha256").update(s).digest("hex");
}

/** Format seconds into a VTT cue timestamp: HH:MM:SS.mmm */
function formatVttTimestamp(totalSeconds) {
  const ms = Math.max(0, Math.round(totalSeconds * 1000));
  const hh = Math.floor(ms / 3_600_000);
  const mm = Math.floor((ms % 3_600_000) / 60_000);
  const ss = Math.floor((ms % 60_000) / 1000);
  const millis = ms % 1000;
  const pad = (n, w = 2) => String(n).padStart(w, "0");
  return `${pad(hh)}:${pad(mm)}:${pad(ss)}.${pad(millis, 3)}`;
}

/**
 * Estimate mp3 duration from a Buffer by walking MPEG-1 Layer III frame
 * headers. We avoid adding a runtime dep (`mp3-duration` etc); the math is
 * straightforward and OpenAI tts-1-hd emits well-formed CBR/VBR MP3.
 *
 * Returns duration in seconds, or null if we cannot parse the stream.
 */
function estimateMp3DurationSec(buf) {
  // Skip ID3v2 tag if present.
  let offset = 0;
  if (
    buf.length > 10 &&
    buf[0] === 0x49 &&
    buf[1] === 0x44 &&
    buf[2] === 0x33
  ) {
    const size =
      ((buf[6] & 0x7f) << 21) |
      ((buf[7] & 0x7f) << 14) |
      ((buf[8] & 0x7f) << 7) |
      (buf[9] & 0x7f);
    offset = 10 + size;
  }

  // MPEG-1 Layer III bitrate table (kbps).
  const BITRATES_V1L3 = [
    null, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, null,
  ];
  // MPEG-2 Layer III bitrate table (kbps).
  const BITRATES_V2L3 = [
    null, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, null,
  ];
  const SAMPLE_RATES_V1 = [44100, 48000, 32000, null];
  const SAMPLE_RATES_V2 = [22050, 24000, 16000, null];
  const SAMPLE_RATES_V25 = [11025, 12000, 8000, null];

  let durationSec = 0;
  let scanned = 0;
  const maxFrames = 200_000; // hard ceiling; tts clips will be far below this.

  while (offset < buf.length - 4 && scanned < maxFrames) {
    if (buf[offset] !== 0xff || (buf[offset + 1] & 0xe0) !== 0xe0) {
      offset++;
      continue;
    }
    const h1 = buf[offset + 1];
    const h2 = buf[offset + 2];
    const versionBits = (h1 >> 3) & 0x03; // 00=2.5, 10=2, 11=1
    const layerBits = (h1 >> 1) & 0x03; // 01=III
    if (layerBits !== 0x01) {
      offset++;
      continue;
    }
    const bitrateIdx = (h2 >> 4) & 0x0f;
    const sampleIdx = (h2 >> 2) & 0x03;
    const padding = (h2 >> 1) & 0x01;
    let bitrateKbps, sampleRate, samplesPerFrame;
    if (versionBits === 0x03) {
      // MPEG-1 Layer III
      bitrateKbps = BITRATES_V1L3[bitrateIdx];
      sampleRate = SAMPLE_RATES_V1[sampleIdx];
      samplesPerFrame = 1152;
    } else if (versionBits === 0x02) {
      // MPEG-2 Layer III
      bitrateKbps = BITRATES_V2L3[bitrateIdx];
      sampleRate = SAMPLE_RATES_V2[sampleIdx];
      samplesPerFrame = 576;
    } else if (versionBits === 0x00) {
      // MPEG-2.5 Layer III
      bitrateKbps = BITRATES_V2L3[bitrateIdx];
      sampleRate = SAMPLE_RATES_V25[sampleIdx];
      samplesPerFrame = 576;
    } else {
      offset++;
      continue;
    }
    if (!bitrateKbps || !sampleRate) {
      offset++;
      continue;
    }
    const frameLen = Math.floor(
      ((samplesPerFrame / 8) * (bitrateKbps * 1000)) / sampleRate + padding,
    );
    if (frameLen < 4) {
      offset++;
      continue;
    }
    durationSec += samplesPerFrame / sampleRate;
    offset += frameLen;
    scanned++;
  }

  return durationSec > 0 ? durationSec : null;
}

/** Build the single-cue VTT body. */
function buildVtt(durationSec, text) {
  const end = formatVttTimestamp(Math.max(durationSec, 0.001));
  // Strip linebreaks so the cue is a single block; VTT allows blank lines but
  // they terminate the cue.
  const cleaned = text.replace(/\s+/g, " ").trim();
  return `WEBVTT\n\n00:00:00.000 --> ${end}\n${cleaned}\n`;
}

async function callTts({ apiKey, voice, text }) {
  const resp = await fetch(TTS_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: TTS_MODEL,
      voice,
      input: text,
      response_format: TTS_FORMAT,
    }),
  });
  if (!resp.ok) {
    const errBody = await resp.text().catch(() => "");
    throw new Error(
      `OpenAI TTS request failed: ${resp.status} ${resp.statusText}\n${errBody}`,
    );
  }
  const arr = await resp.arrayBuffer();
  return Buffer.from(arr);
}

function loadProject(slug) {
  const file = path.join(rootDir, "data", "projects", `${slug}.json`);
  if (!fs.existsSync(file)) {
    throw new Error(`Project file not found: ${file}`);
  }
  const raw = JSON.parse(fs.readFileSync(file, "utf8"));
  const project = raw.project ?? raw;
  if (!project || !Array.isArray(project.history)) {
    throw new Error(
      `Project ${slug} is missing a history[] array at .project.history`,
    );
  }
  return project;
}

function loadManifest(manifestPath) {
  if (!fs.existsSync(manifestPath)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function main() {
  const args = parseArgs(process.argv);

  if (process.env.CI) {
    console.log(
      "[voiceover] CI environment detected — skipping in CI (no API calls, no credit usage).",
    );
    process.exit(0);
  }

  const slug = args.project;
  if (!slug || typeof slug !== "string") {
    console.error(
      "Usage: node scripts/generate-voiceover.mjs --project <slug> [--voice <name>]",
    );
    process.exit(2);
  }

  const voice = (args.voice && typeof args.voice === "string" ? args.voice : DEFAULT_VOICE);
  if (!VALID_VOICES.has(voice)) {
    console.error(
      `Unknown voice "${voice}". Valid voices: ${Array.from(VALID_VOICES).join(", ")}`,
    );
    process.exit(2);
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.error(
      "OPENAI_API_KEY is not set. This script calls OpenAI directly for TTS " +
        "(OpenRouter does not proxy TTS endpoints). Export OPENAI_API_KEY and re-run.",
    );
    process.exit(1);
  }

  const project = loadProject(slug);
  const outDir = path.join(rootDir, "public", "voiceover", slug);
  fs.mkdirSync(outDir, { recursive: true });
  const manifestPath = path.join(outDir, "manifest.json");
  const existingManifest = loadManifest(manifestPath);
  const existingByMilestone = new Map(
    existingManifest.map((e) => [e.milestoneId, e]),
  );

  console.log(
    `[voiceover] project=${slug} voice=${voice} model=${TTS_MODEL} milestones=${project.history.length}`,
  );

  const nextManifest = [];
  let generated = 0;
  let skipped = 0;

  for (const milestone of project.history) {
    if (!milestone || typeof milestone.id !== "string") {
      console.warn(
        `[voiceover] skipping milestone without an id: ${JSON.stringify(milestone)?.slice(0, 80)}`,
      );
      continue;
    }
    const text = (milestone.summary ?? "").trim();
    if (!text) {
      console.warn(`[voiceover] milestone ${milestone.id} has empty summary; skipping.`);
      continue;
    }
    const sourceHash = sha256(`${text}${voice}${TTS_MODEL}`);
    const mp3Rel = `/voiceover/${slug}/${milestone.id}.mp3`;
    const vttRel = `/voiceover/${slug}/${milestone.id}.vtt`;
    const mp3Abs = path.join(outDir, `${milestone.id}.mp3`);
    const vttAbs = path.join(outDir, `${milestone.id}.vtt`);

    const prior = existingByMilestone.get(milestone.id);
    const filesExist = fs.existsSync(mp3Abs) && fs.existsSync(vttAbs);

    if (prior && prior.sourceHash === sourceHash && filesExist) {
      console.log(`[voiceover]  = skip ${milestone.id} (hash match)`);
      nextManifest.push({ ...prior });
      skipped++;
      continue;
    }

    console.log(`[voiceover]  > tts  ${milestone.id} (${text.length} chars)`);
    const mp3 = await callTts({ apiKey, voice, text });
    fs.writeFileSync(mp3Abs, mp3);
    const durationSec = estimateMp3DurationSec(mp3) ?? Math.max(1, text.length / 15);
    fs.writeFileSync(vttAbs, buildVtt(durationSec, text), "utf8");
    nextManifest.push({
      milestoneId: milestone.id,
      mp3Path: mp3Rel,
      vttPath: vttRel,
      durationSec: Number(durationSec.toFixed(3)),
      voiceId: voice,
      model: TTS_MODEL,
      sourceHash,
    });
    generated++;
  }

  fs.writeFileSync(
    manifestPath,
    JSON.stringify(nextManifest, null, 2) + "\n",
    "utf8",
  );
  console.log(
    `[voiceover] done. generated=${generated} skipped=${skipped} manifest=${path.relative(rootDir, manifestPath)}`,
  );
}

main().catch((err) => {
  console.error(err?.stack ?? err);
  process.exit(1);
});
