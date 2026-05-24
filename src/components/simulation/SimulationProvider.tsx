'use client';

/**
 * SimulationProvider — Wave C1
 *
 * React context that wires useNarration + useKeyboardShortcuts together and
 * provides the unified simulation state to all child components. Any component
 * inside <SimulationProvider> can call useSimulation() to read/drive playback,
 * milestone position, and keyboard shortcuts without prop-drilling.
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { Project, ProjectMilestone } from '@/types/projects';
import { useNarration, type NarrationMode } from '@/hooks/simulation/useNarration';
import {
  useKeyboardShortcuts,
  type ShortcutEntry,
  type UseKeyboardShortcutsReturn,
} from '@/hooks/simulation/useKeyboardShortcuts';

// ---------------------------------------------------------------------------
// Context value type
// ---------------------------------------------------------------------------

export interface SimulationContextValue {
  // Milestone navigation
  milestones: ProjectMilestone[];
  currentIndex: number;
  currentMilestone: ProjectMilestone | null;
  seekTo: (index: number) => void;

  // Playback
  isPlaying: boolean;
  play: () => void;
  pause: () => void;

  // Narration (from useNarration)
  captionText: string;
  narrationMode: NarrationMode;

  // Map
  activeWaypointId: string | undefined;
  setActiveWaypointId: (id: string | undefined) => void;

  // Keyboard shortcuts (from useKeyboardShortcuts)
  shortcuts: ShortcutEntry[];
  registerShortcut: UseKeyboardShortcutsReturn['registerShortcut'];
  unregisterShortcut: UseKeyboardShortcutsReturn['unregisterShortcut'];
}

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

const SimulationContext = createContext<SimulationContextValue | null>(null);

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useSimulation(): SimulationContextValue {
  const ctx = useContext(SimulationContext);
  if (!ctx) {
    throw new Error('useSimulation() must be used inside <SimulationProvider>.');
  }
  return ctx;
}

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

export interface SimulationProviderProps {
  project: Project;
  children: React.ReactNode;
}

export function SimulationProvider({ project, children }: SimulationProviderProps) {
  const narration = useNarration(project);
  const { registerShortcut, unregisterShortcut, shortcuts } = useKeyboardShortcuts();

  const milestones = project.history;

  // Local index — driven by narration but also overridable via seekTo().
  const [currentIndex, setCurrentIndex] = useState(0);
  const [activeWaypointId, setActiveWaypointId] = useState<string | undefined>(undefined);

  // Derived
  const currentMilestone = milestones[currentIndex] ?? null;
  const isPlaying = narration.state.status === 'playing';

  // -------------------------------------------------------------------------
  // Sync local index when narration advances autonomously (e.g. auto-play).
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (!narration.currentMilestoneId) return;
    const idx = milestones.findIndex((m) => m.id === narration.currentMilestoneId);
    if (idx !== -1 && idx !== currentIndex) {
      setCurrentIndex(idx);
    }
  }, [narration.currentMilestoneId, milestones, currentIndex]);

  // -------------------------------------------------------------------------
  // seekTo(index): update local index + tell narration to seek too.
  // -------------------------------------------------------------------------
  const seekTo = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(index, milestones.length - 1));
      const milestone = milestones[clamped];
      if (!milestone) return;
      setCurrentIndex(clamped);
      narration.seekTo(milestone.id);
    },
    [milestones, narration],
  );

  // -------------------------------------------------------------------------
  // play / pause delegate to narration.
  // -------------------------------------------------------------------------
  const play = useCallback(() => narration.play(), [narration]);
  const pause = useCallback(() => narration.pause(), [narration]);

  // -------------------------------------------------------------------------
  // Context value (memoised to avoid unnecessary re-renders).
  // -------------------------------------------------------------------------
  const value = useMemo<SimulationContextValue>(
    () => ({
      milestones,
      currentIndex,
      currentMilestone,
      seekTo,
      isPlaying,
      play,
      pause,
      captionText: narration.captionText,
      narrationMode: narration.mode,
      activeWaypointId,
      setActiveWaypointId,
      shortcuts,
      registerShortcut,
      unregisterShortcut,
    }),
    [
      milestones,
      currentIndex,
      currentMilestone,
      seekTo,
      isPlaying,
      play,
      pause,
      narration.captionText,
      narration.mode,
      activeWaypointId,
      shortcuts,
      registerShortcut,
      unregisterShortcut,
    ],
  );

  return (
    <SimulationContext.Provider value={value}>
      {children}
    </SimulationContext.Provider>
  );
}
