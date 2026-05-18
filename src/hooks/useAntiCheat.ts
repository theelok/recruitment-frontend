"use client";

import { useEffect, useRef } from "react";
import screenfull from "screenfull";

type ViolationType =
  | "TAB_SWITCH"
  | "WINDOW_BLUR"
  | "FULLSCREEN_EXIT"
  | "BLOCKED_SHORTCUT"
  | "COPY_ACTION"
  | "RIGHT_CLICK";

type UseAntiCheatParams = {
  enabled: boolean;
  sessionId: string | null;
  questionId: string | null;
  onDisqualified: () => void;
  onViolation?: (type: ViolationType) => void;
};

type UseAntiCheatReturn = {
  requestFullscreenFromGesture: () => Promise<boolean>;
};

export function useAntiCheat({
  enabled,
  sessionId,
  questionId,
  onDisqualified,
  onViolation,
}: UseAntiCheatParams): UseAntiCheatReturn {
  const lockedRef = useRef(false);
  const needsUserGestureRef = useRef(false);
  const sessionActiveRef = useRef(true);
  const lastViolationAtRef = useRef<Record<ViolationType, number>>({
    TAB_SWITCH: 0,
    WINDOW_BLUR: 0,
    FULLSCREEN_EXIT: 0,
    BLOCKED_SHORTCUT: 0,
    COPY_ACTION: 0,
    RIGHT_CLICK: 0,
  });
  const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:5205";

  const requestFullscreenFromGesture = async (): Promise<boolean> => {
    if (!screenfull.isEnabled || lockedRef.current) return false;
    lockedRef.current = true;
    try {
      await screenfull.request(document.documentElement);
      needsUserGestureRef.current = false;
      return true;
    } catch {
      needsUserGestureRef.current = true;
      return false;
    } finally {
      lockedRef.current = false;
    }
  };

  useEffect(() => {
    if (!enabled || !sessionId) return;
    sessionActiveRef.current = true;

    const reportViolation = async (
      type: ViolationType,
      meta?: Record<string, unknown>,
    ) => {
      if (!sessionId || !sessionActiveRef.current) return;

      try {
        const response = await fetch(`${baseUrl}/api/exam/violation`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId,
            type,
            questionId,
            meta,
          }),
        });

        // Session may already be completed/disqualified; stop further reporting.
        if (response.status === 409) {
          sessionActiveRef.current = false;
          return;
        }
        if (!response.ok) return;
        onViolation?.(type);
        const payload = await response.json();
        if (payload.status === "disqualified") {
          sessionActiveRef.current = false;
          onDisqualified();
        }
      } catch {
        // Ignore transient network errors in anti-cheat logging path.
      }
    };

    const blockShortcuts = (event: KeyboardEvent) => {
      if (!sessionActiveRef.current) return;
      const key = event.key.toLowerCase();
      const combo =
        (event.ctrlKey || event.metaKey) &&
        ["c", "v", "x", "a", "p", "s", "u"].includes(key);
      const devtools =
        event.key === "F12" ||
        (event.ctrlKey && event.shiftKey && ["i", "j", "c"].includes(key));

      if (combo || devtools) {
        event.preventDefault();
        void reportViolation("BLOCKED_SHORTCUT", { key: event.key });
      }
    };

    const onVisibilityChange = async () => {
      if (!sessionActiveRef.current) return;
      if (document.visibilityState !== "visible") {
        await reportViolation("TAB_SWITCH", {
          visibilityState: document.visibilityState,
        });
      }
    };

    const onBlur = async () => {
      if (!sessionActiveRef.current) return;
      await reportViolation("WINDOW_BLUR");
    };

    const onCopy = async () => {
      if (!sessionActiveRef.current) return;
      await reportViolation("COPY_ACTION");
    };

    const onRightClick = async (event: MouseEvent) => {
      if (!sessionActiveRef.current) return;
      event.preventDefault();
      await reportViolation("RIGHT_CLICK");
    };

    const onFullscreenChange = () => {
      if (!sessionActiveRef.current) return;
      if (!screenfull.isEnabled) return;
      if (!screenfull.isFullscreen) {
        needsUserGestureRef.current = true;
        void reportViolation("FULLSCREEN_EXIT");
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("blur", onBlur);
    document.addEventListener("copy", onCopy);
    document.addEventListener("contextmenu", onRightClick);
    window.addEventListener("keydown", blockShortcuts);
    if (screenfull.isEnabled) {
      screenfull.on("change", onFullscreenChange);
    }

    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("contextmenu", onRightClick);
      window.removeEventListener("keydown", blockShortcuts);
      if (screenfull.isEnabled) {
        screenfull.off("change", onFullscreenChange);
      }
    };
  }, [baseUrl, enabled, onDisqualified, onViolation, questionId, sessionId]);

  return { requestFullscreenFromGesture };
}
