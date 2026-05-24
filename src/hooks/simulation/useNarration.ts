"use client";

/**
 * useNarration — A4 narration primitive.
 *
 * Plays per-milestone audio with always-on captions. Two modes:
 *
 * 1. mp3 mode (preferred): fetches `/voiceover/<project.id>/manifest.json`
 *    on mount. If the manifest is present and valid, drives an HTMLAudioElement
 *    for each milestone and reads captions from the accompanying WebVTT track.
 *
 * 2. Web Speech mode (fallback): constructs a SpeechSynthesisUtterance per
 *    milestone from `project.history[i].summary`. Emits word-by-word caption
 *    text via the `boundary` event.
 *
 * Both modes expose the same return shape so consumers (CaptionTrack, scrubber
 * B2, etc.) are mode-agnostic.
 *
 * -------------------------------------------------------------------------
 * A2 Manifest Schema (assumed)
 * -------------------------------------------------------------------------
 * GET /voiceover/<projectId>/manifest.json
 *
 * {
 *   "version": 1,
 *   "projectId": "navan-rail",
 *   "milestones": [
 *     {
 *       "id": "m1-navan-feasibility",        // matches ProjectMilestone.id
 *       "mp3": "/voiceover/navan-rail/m1-navan-feasibility.mp3",
 *       "vtt": "/voiceover/navan-rail/m1-navan-feasibility.vtt"  // optional
 *     }
 *   ]
 * }
 *
 * Rules A4 relies on:
 *   - `milestones[i].id` MUST match `project.history[i].id` (order-independent
 *     lookup is used, but the ids must be identical strings).
 *   - `milestones[i].mp3` MUST be an absolute URL path (starts with "/").
 *   - `milestones[i].vtt` is optional; if omitted, A4 shows the full
 *     `summary` text as the caption instead of VTT cue text.
 *   - HTTP 404 on the manifest URL switches A4 to Web Speech mode gracefully.
 *   - Any other fetch error also falls back to Web Speech mode.
 *
 * If A2 changes this schema (e.g. renames keys or alters the URL convention),
 * update the `VoiceoverManifest` type and `fetchManifest` function below, and
 * bump `MANIFEST_VERSION` to detect stale cached responses.
 * -------------------------------------------------------------------------
 *
 * SSR safety: all `window.speechSynthesis`, `new Audio(...)`, and
 * `window.matchMedia` calls are deferred to `useEffect` hooks so the module
 * is safe to import in a Next.js RSC tree. The hook renders nothing on the
 * server.
 *
 * Reduced motion: useReducedMotion() (A3) is honoured — auto-advance
 * scheduling is disabled when the user prefers reduced motion. Playback
 * itself (play / pause / stop) is unaffected.
 */

import { useCallback, useEffect, useReducer, useRef } from "react";
import type { Project } from "@/types/projects";
import { useReducedMotion } from "@/hooks/simulation/useReducedMotion";

// ---------------------------------------------------------------------------
// A2 Manifest types
// ---------------------------------------------------------------------------

const MANIFEST_VERSION = 1;

interface ManifestMilestone {
  id: string;
  mp3: string;
  vtt?: string;
}

interface VoiceoverManifest {
  version: number;
  projectId: string;
  milestones: ManifestMilestone[];
}

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export type NarrationMode = "mp3" | "speech" | "idle";

export type NarrationStatus = "idle" | "loading" | "playing" | "paused" | "stopped" | "error";

export interface NarrationState {
  status: NarrationStatus;
  error: string | null;
}

export interface UseNarrationReturn {
  /** Start or resume playback from the current milestone. */
  play: () => void;
  /** Pause playback at the current position. */
  pause: () => void;
  /** Stop playback and reset to the first milestone. */
  stop: () => void;
  /**
   * Jump to a specific milestone by id. B2 (scrubber) calls this when the
   * user scrubs the timeline.
   */
  seekTo: (milestoneId: string) => void;
  /** Current playback state. */
  state: NarrationState;
  /** Id of the milestone currently playing or most recently played. */
  currentMilestoneId: string | null;
  /** Caption text to display. Updated continuously during playback. */
  captionText: string;
  /** Active narration mode. "idle" until the manifest fetch resolves. */
  mode: NarrationMode;
}

// ---------------------------------------------------------------------------
// State machine
// ---------------------------------------------------------------------------

type InternalState = {
  narrationStatus: NarrationStatus;
  currentMilestoneIndex: number;
  captionText: string;
  mode: NarrationMode;
  manifest: VoiceoverManifest | null;
  error: string | null;
};

type Action =
  | { type: "MANIFEST_LOADED"; manifest: VoiceoverManifest }
  | { type: "MANIFEST_FAILED" }
  | { type: "PLAY" }
  | { type: "PAUSE" }
  | { type: "STOP" }
  | { type: "SEEK"; milestoneIndex: number }
  | { type: "CAPTION_UPDATE"; text: string }
  | { type: "MILESTONE_ENDED" }
  | { type: "ERROR"; message: string };

function initialState(): InternalState {
  return {
    narrationStatus: "idle",
    currentMilestoneIndex: 0,
    captionText: "",
    mode: "idle",
    manifest: null,
    error: null,
  };
}

function reducer(state: InternalState, action: Action): InternalState {
  switch (action.type) {
    case "MANIFEST_LOADED":
      return {
        ...state,
        manifest: action.manifest,
        mode: "mp3",
        narrationStatus: "idle",
      };
    case "MANIFEST_FAILED":
      return {
        ...state,
        manifest: null,
        mode: "speech",
        narrationStatus: "idle",
      };
    case "PLAY":
      return { ...state, narrationStatus: "playing", error: null };
    case "PAUSE":
      return { ...state, narrationStatus: "paused" };
    case "STOP":
      return { ...state, narrationStatus: "stopped", currentMilestoneIndex: 0, captionText: "" };
    case "SEEK":
      return { ...state, currentMilestoneIndex: action.milestoneIndex, captionText: "" };
    case "CAPTION_UPDATE":
      return { ...state, captionText: action.text };
    case "MILESTONE_ENDED":
      return {
        ...state,
        currentMilestoneIndex: state.currentMilestoneIndex + 1,
        captionText: "",
      };
    case "ERROR":
      return { ...state, narrationStatus: "error", error: action.message };
    default:
      return state;
  }
}

// ---------------------------------------------------------------------------
// Manifest fetch
// ---------------------------------------------------------------------------

async function fetchManifest(projectId: string): Promise<VoiceoverManifest | null> {
  try {
    const res = await fetch(`/voiceover/${projectId}/manifest.json`);
    if (res.status === 404) return null;
    if (!res.ok) return null;
    const data: unknown = await res.json();
    // Minimal validation
    if (
      typeof data === "object" &&
      data !== null &&
      "version" in data &&
      (data as VoiceoverManifest).version === MANIFEST_VERSION &&
      "milestones" in data &&
      Array.isArray((data as VoiceoverManifest).milestones)
    ) {
      return data as VoiceoverManifest;
    }
    return null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useNarration(project: Project): UseNarrationReturn {
  const [state, dispatch] = useReducer(reducer, undefined, initialState);
  const reducedMotion = useReducedMotion();

  // Refs for imperative audio/speech handles — not part of React state.
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const milestones = project.history;
  const currentMilestone = milestones[state.currentMilestoneIndex] ?? null;
  const currentMilestoneId = currentMilestone?.id ?? null;

  // -------------------------------------------------------------------------
  // Manifest fetch on mount (SSR-safe: runs only on client)
  // -------------------------------------------------------------------------

  useEffect(() => {
    let cancelled = false;
    fetchManifest(project.id).then((manifest) => {
      if (cancelled) return;
      if (manifest) {
        dispatch({ type: "MANIFEST_LOADED", manifest });
      } else {
        dispatch({ type: "MANIFEST_FAILED" });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [project.id]);

  // -------------------------------------------------------------------------
  // Cleanup on unmount
  // -------------------------------------------------------------------------

  useEffect(() => {
    return () => {
      if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = "";
      }
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // -------------------------------------------------------------------------
  // Helpers: stop all active audio
  // -------------------------------------------------------------------------

  const stopAll = useCallback(() => {
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    utteranceRef.current = null;
  }, []);

  // -------------------------------------------------------------------------
  // mp3 playback
  // -------------------------------------------------------------------------

  const playMp3Milestone = useCallback(
    (milestoneIndex: number) => {
      const milestone = milestones[milestoneIndex];
      if (!milestone || !state.manifest) return;

      const manifestEntry = state.manifest.milestones.find((m) => m.id === milestone.id);
      if (!manifestEntry) {
        // No audio for this milestone — show full summary as caption and
        // optionally advance if not in reduced-motion mode.
        dispatch({ type: "CAPTION_UPDATE", text: milestone.summary });
        if (!reducedMotion) {
          autoAdvanceTimerRef.current = setTimeout(() => {
            dispatch({ type: "MILESTONE_ENDED" });
          }, 5000);
        }
        return;
      }

      // Reuse or create audio element
      if (!audioRef.current) {
        audioRef.current = new Audio();
      }
      const audio = audioRef.current;
      audio.pause();
      audio.src = manifestEntry.mp3;

      // Set initial caption to full summary; VTT cues will override if present
      dispatch({ type: "CAPTION_UPDATE", text: milestone.summary });

      // Add VTT caption track if provided
      // We remove previous tracks first
      while (audio.textTracks.length > 0) {
        // HTMLAudioElement tracks can't be removed via API; we recreate the element
        break;
      }

      if (manifestEntry.vtt) {
        // Recreate audio element to clear previous tracks cleanly
        const fresh = new Audio(manifestEntry.mp3);
        const track = document.createElement("track");
        track.kind = "captions";
        track.src = manifestEntry.vtt;
        track.default = true;
        fresh.appendChild(track);

        // Listen for VTT cue changes
        fresh.addEventListener("loadedmetadata", () => {
          const textTrack = fresh.textTracks[0];
          if (textTrack) {
            textTrack.mode = "hidden"; // managed, not rendered by browser
            textTrack.addEventListener("cuechange", () => {
              const activeCues = textTrack.activeCues;
              if (activeCues && activeCues.length > 0) {
                const cue = activeCues[0] as VTTCue;
                dispatch({ type: "CAPTION_UPDATE", text: cue.text });
              }
            });
          }
        });

        fresh.addEventListener("ended", () => {
          dispatch({ type: "MILESTONE_ENDED" });
        });
        fresh.addEventListener("error", () => {
          dispatch({ type: "ERROR", message: `Audio failed for milestone ${milestone.id}` });
        });

        audioRef.current = fresh;
        fresh.play().catch(() => {
          dispatch({ type: "ERROR", message: "Audio playback was blocked by the browser." });
        });
      } else {
        audio.src = manifestEntry.mp3;
        audio.onended = () => dispatch({ type: "MILESTONE_ENDED" });
        audio.onerror = () =>
          dispatch({ type: "ERROR", message: `Audio failed for milestone ${milestone.id}` });
        audio.play().catch(() => {
          dispatch({ type: "ERROR", message: "Audio playback was blocked by the browser." });
        });
      }
    },
    [milestones, reducedMotion, state.manifest],
  );

  // -------------------------------------------------------------------------
  // Web Speech playback
  // -------------------------------------------------------------------------

  const playSpeechMilestone = useCallback(
    (milestoneIndex: number) => {
      if (typeof window === "undefined" || !window.speechSynthesis) return;
      const milestone = milestones[milestoneIndex];
      if (!milestone) return;

      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(milestone.summary);
      utteranceRef.current = utterance;

      // Pick up speech settings saved by the ACCESS widget (8gi.a11y.v2).
      // Falls back to defaults if the widget hasn't been used yet.
      try {
        const a11y = JSON.parse(localStorage.getItem('8gi.a11y.v2') ?? '{}') as Record<string, unknown>;
        utterance.rate  = typeof a11y.speechRate  === 'number' ? a11y.speechRate  : 1.0;
        utterance.pitch = typeof a11y.speechPitch === 'number' ? a11y.speechPitch : 1.0;
        if (typeof a11y.speechVoice === 'string' && a11y.speechVoice) {
          const v = window.speechSynthesis.getVoices().find((vx) => vx.voiceURI === a11y.speechVoice);
          if (v) utterance.voice = v;
        }
      } catch { /* localStorage unavailable — use browser defaults */ }

      // Show full summary immediately as caption fallback
      dispatch({ type: "CAPTION_UPDATE", text: milestone.summary });

      // Word-by-word highlighting via boundary event
      utterance.addEventListener("boundary", (event: SpeechSynthesisEvent) => {
        if (event.name === "word") {
          const wordStart = event.charIndex;
          const wordLength = event.charLength ?? 0;
          const word = milestone.summary.slice(wordStart, wordStart + wordLength);
          if (word) {
            dispatch({ type: "CAPTION_UPDATE", text: word });
          }
        }
      });

      utterance.addEventListener("end", () => {
        // Show full summary again briefly before advance
        dispatch({ type: "CAPTION_UPDATE", text: milestone.summary });
        dispatch({ type: "MILESTONE_ENDED" });
      });

      utterance.addEventListener("error", (event: SpeechSynthesisErrorEvent) => {
        // "interrupted" fires when we cancel intentionally — not a real error
        if (event.error !== "interrupted") {
          dispatch({ type: "ERROR", message: `Speech synthesis error: ${event.error}` });
        }
      });

      window.speechSynthesis.speak(utterance);
    },
    [milestones],
  );

  // -------------------------------------------------------------------------
  // React to state changes: start playback when status transitions to "playing"
  // -------------------------------------------------------------------------

  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    if (state.narrationStatus !== "playing") return;
    if (state.mode === "idle") return;

    if (state.mode === "mp3") {
      playMp3Milestone(state.currentMilestoneIndex);
    } else if (state.mode === "speech") {
      playSpeechMilestone(state.currentMilestoneIndex);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.narrationStatus, state.currentMilestoneIndex, state.mode]);

  // Auto-advance to the next milestone when MILESTONE_ENDED fires
  useEffect(() => {
    if (state.narrationStatus !== "playing") return;
    const nextIndex = state.currentMilestoneIndex;
    // If we've moved beyond the last milestone, stop
    if (nextIndex >= milestones.length) {
      dispatch({ type: "STOP" });
    }
    // Otherwise playback will restart via the effect above (status stays "playing",
    // milestoneIndex changed — both are in the deps).
  }, [state.currentMilestoneIndex, state.narrationStatus, milestones.length]);

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  const play = useCallback(() => {
    stopAll();
    dispatch({ type: "PLAY" });
  }, [stopAll]);

  const pause = useCallback(() => {
    if (audioRef.current) audioRef.current.pause();
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.pause();
    }
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
    dispatch({ type: "PAUSE" });
  }, []);

  const stop = useCallback(() => {
    stopAll();
    dispatch({ type: "STOP" });
  }, [stopAll]);

  const seekTo = useCallback(
    (milestoneId: string) => {
      const idx = milestones.findIndex((m) => m.id === milestoneId);
      if (idx === -1) return;
      stopAll();
      dispatch({ type: "SEEK", milestoneIndex: idx });
    },
    [milestones, stopAll],
  );

  return {
    play,
    pause,
    stop,
    seekTo,
    state: { status: state.narrationStatus, error: state.error },
    currentMilestoneId,
    captionText: state.captionText,
    mode: state.mode,
  };
}
