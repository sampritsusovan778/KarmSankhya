"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  shouldCountFocusViolation,
  type ProctoringEventType,
} from "@/modules/assessment-ai/domain";

const FOCUS_DEBOUNCE_MS = 1500;
const FULLSCREEN_GRACE_MS = 1000;

export function useExamLockdown({
  active,
  onViolation,
}: {
  active: boolean;
  onViolation: (type: ProctoringEventType, message: string) => void;
}) {
  const lastFocusStrikeRef = useRef<number>(0);
  const enteredFullscreenAtRef = useRef<number>(0);
  const onViolationRef = useRef(onViolation);
  onViolationRef.current = onViolation;

  const [isFullscreen, setIsFullscreen] = useState(false);

  const enterFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
      enteredFullscreenAtRef.current = Date.now();
      setIsFullscreen(true);
      return true;
    } catch {
      setIsFullscreen(false);
      return false;
    }
  }, []);

  const exitFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore browser policy errors on exit.
    }
    setIsFullscreen(false);
  }, []);

  useEffect(() => {
    if (!active) return;

    const handleVisibility = () => {
      if (document.hidden) {
        const now = Date.now();
        if (shouldCountFocusViolation(lastFocusStrikeRef.current, now, FOCUS_DEBOUNCE_MS)) {
          lastFocusStrikeRef.current = now;
          onViolationRef.current("TAB_SWITCH", "Tab switched or minimized during exam.");
        }
      }
    };

    const handleBlur = () => {
      const now = Date.now();
      if (shouldCountFocusViolation(lastFocusStrikeRef.current, now, FOCUS_DEBOUNCE_MS)) {
        lastFocusStrikeRef.current = now;
        onViolationRef.current("WINDOW_BLUR", "Exam window lost focus.");
      }
    };

    const handleFullscreenChange = () => {
      const inFs = Boolean(document.fullscreenElement);
      setIsFullscreen(inFs);
      if (!inFs) {
        const now = Date.now();
        if (now - enteredFullscreenAtRef.current > FULLSCREEN_GRACE_MS) {
          if (shouldCountFocusViolation(lastFocusStrikeRef.current, now, FULLSCREEN_GRACE_MS)) {
            lastFocusStrikeRef.current = now;
            onViolationRef.current("FULLSCREEN_EXIT", "Exited fullscreen mode during exam.");
          }
        }
      }
    };

    const handleBlockedClipboard = (event: Event) => {
      event.preventDefault();
      onViolationRef.current("BLOCKED_SHORTCUT", `Blocked ${event.type} action during exam.`);
    };

    const handleContextMenu = (event: MouseEvent) => {
      event.preventDefault();
    };

    const handleSelectStart = (event: Event) => {
      event.preventDefault();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      const isDevTools =
        event.key === "F12" ||
        (mod && event.shiftKey && (key === "i" || key === "j" || key === "c"));
      const isRestricted = mod && (key === "c" || key === "v" || key === "x" || key === "u");

      if (isDevTools || isRestricted) {
        event.preventDefault();
        onViolationRef.current(
          "BLOCKED_SHORTCUT",
          `Blocked restricted keyboard shortcut (${event.key}).`
        );
      }
    };

    setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("blur", handleBlur);
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("copy", handleBlockedClipboard);
    document.addEventListener("cut", handleBlockedClipboard);
    document.addEventListener("paste", handleBlockedClipboard);
    document.addEventListener("contextmenu", handleContextMenu);
    document.addEventListener("selectstart", handleSelectStart);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("blur", handleBlur);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("copy", handleBlockedClipboard);
      document.removeEventListener("cut", handleBlockedClipboard);
      document.removeEventListener("paste", handleBlockedClipboard);
      document.removeEventListener("contextmenu", handleContextMenu);
      document.removeEventListener("selectstart", handleSelectStart);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [active]);

  return {
    isFullscreen,
    enterFullscreen,
    exitFullscreen,
  };
}
