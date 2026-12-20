"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  shouldCountFocusViolation,
  type ProctoringEventType,
} from "@/modules/assessment-ai/domain";

const STRIKE_COOLDOWN_MS = 2500;
const FULLSCREEN_GRACE_MS = 1000;

export function useExamLockdown({
  active,
  onViolation,
}: {
  active: boolean;
  onViolation: (type: ProctoringEventType, message: string) => void;
}) {
  const lastStrikeAtRef = useRef<number>(0);
  const enteredFullscreenAtRef = useRef<number>(0);
  const wasFullscreenRef = useRef<boolean>(false);
  const onViolationRef = useRef(onViolation);
  onViolationRef.current = onViolation;

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [windowBlurred, setWindowBlurred] = useState(false);

  const emitDebouncedStrike = useCallback(
    (type: ProctoringEventType, message: string) => {
      const now = Date.now();
      if (shouldCountFocusViolation(lastStrikeAtRef.current, now, STRIKE_COOLDOWN_MS)) {
        lastStrikeAtRef.current = now;
        onViolationRef.current(type, message);
      }
    },
    []
  );

  const enterFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
      enteredFullscreenAtRef.current = Date.now();
      wasFullscreenRef.current = true;
      setIsFullscreen(true);
      setWindowBlurred(false);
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
      // Ignore browser exit errors.
    }
    wasFullscreenRef.current = false;
    setIsFullscreen(false);
  }, []);

  useEffect(() => {
    if (!active) return;

    const initialFs = Boolean(document.fullscreenElement);
    setIsFullscreen(initialFs);
    wasFullscreenRef.current = initialFs;

    const checkFullscreenState = () => {
      const hasFsElement = Boolean(document.fullscreenElement);
      const viewportShrunk =
        wasFullscreenRef.current &&
        window.innerHeight < window.screen.availHeight - 140;
      const inFs = hasFsElement && !viewportShrunk;

      setIsFullscreen(inFs);
      if (inFs) {
        wasFullscreenRef.current = true;
        return;
      }

      if (Date.now() - enteredFullscreenAtRef.current > FULLSCREEN_GRACE_MS) {
        emitDebouncedStrike(
          "FULLSCREEN_EXIT",
          viewportShrunk
            ? "Browser viewport exited fullscreen dimensions (possible F11/resize)."
            : "Exited fullscreen mode during active exam."
        );
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        setWindowBlurred(true);
        emitDebouncedStrike("TAB_SWITCH", "Tab switched or browser minimized during exam.");
      }
    };

    const handleBlur = () => {
      setWindowBlurred(true);
      emitDebouncedStrike("WINDOW_BLUR", "Browser window lost focus during exam.");
    };

    const handleFocus = () => {
      setWindowBlurred(false);
    };

    const handleBlockedEvent = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
      emitDebouncedStrike(
        "BLOCKED_SHORTCUT",
        `Blocked ${event.type} action during exam.`
      );
    };

    const handleContextMenu = (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
    };

    const handleDragStart = (event: DragEvent) => {
      event.preventDefault();
    };

    const handleKeyDownCapture = (event: KeyboardEvent) => {
      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      const isFunctionLock =
        event.key === "F11" ||
        event.key === "F12" ||
        event.key === "Escape" ||
        event.key === "PrintScreen";
      const isDevTools =
        mod && event.shiftKey && (key === "i" || key === "j" || key === "c");
      const isRestrictedMod =
        mod &&
        (key === "c" || key === "v" || key === "x" || key === "u" || key === "p" || key === "s");

      if (isFunctionLock || isDevTools || isRestrictedMod) {
        event.preventDefault();
        event.stopPropagation();
        emitDebouncedStrike(
          "BLOCKED_SHORTCUT",
          `Blocked restricted key/shortcut (${event.key}).`
        );
      }
    };

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    // Capture-phase keydown catches F11/Escape/PrintScreen/DevTools before page handlers.
    window.addEventListener("keydown", handleKeyDownCapture, { capture: true });
    document.addEventListener("fullscreenchange", checkFullscreenState);
    window.addEventListener("resize", checkFullscreenState);
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("focus", handleFocus);
    document.addEventListener("copy", handleBlockedEvent, { capture: true });
    document.addEventListener("cut", handleBlockedEvent, { capture: true });
    document.addEventListener("paste", handleBlockedEvent, { capture: true });
    document.addEventListener("contextmenu", handleContextMenu, { capture: true });
    document.addEventListener("selectstart", handleBlockedEvent, { capture: true });
    document.addEventListener("dragstart", handleDragStart, { capture: true });
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("keydown", handleKeyDownCapture, { capture: true });
      document.removeEventListener("fullscreenchange", checkFullscreenState);
      window.removeEventListener("resize", checkFullscreenState);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("copy", handleBlockedEvent, { capture: true });
      document.removeEventListener("cut", handleBlockedEvent, { capture: true });
      document.removeEventListener("paste", handleBlockedEvent, { capture: true });
      document.removeEventListener("contextmenu", handleContextMenu, { capture: true });
      document.removeEventListener("selectstart", handleBlockedEvent, { capture: true });
      document.removeEventListener("dragstart", handleDragStart, { capture: true });
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [active, emitDebouncedStrike]);

  return {
    isFullscreen,
    windowBlurred,
    enterFullscreen,
    exitFullscreen,
    clearBlur: () => setWindowBlurred(false),
  };
}
