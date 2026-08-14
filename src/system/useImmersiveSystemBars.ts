import { useEffect } from "react";
import { AppState, Platform } from "react-native";
import * as NavigationBar from "expo-navigation-bar";
import { setStatusBarHidden } from "expo-status-bar";

const REHIDE_AFTER_SYSTEM_GESTURE_MS = 650;

/**
 * Keeps the visual novel edge-to-edge while still allowing Android users to
 * reveal system navigation temporarily with an edge swipe.
 *
 * Native startup behaviour is configured in app.json. This runtime guard
 * handles OEMs that restore their bars after an app switch or permission UI.
 */
export function useImmersiveSystemBars(): void {
  useEffect(() => {
    let mounted = true;
    let rehideTimer: ReturnType<typeof setTimeout> | null = null;

    const clearRehideTimer = () => {
      if (!rehideTimer) return;
      clearTimeout(rehideTimer);
      rehideTimer = null;
    };

    const hideSystemBars = () => {
      if (!mounted) return;
      // Avoid a visible fade on cold start; the development launcher can
      // briefly restore system chrome before React mounts this guard.
      setStatusBarHidden(true, "none");
      if (Platform.OS === "android") {
        void NavigationBar.setVisibilityAsync("hidden").catch(() => undefined);
      }
    };

    const scheduleHide = (delay = 80) => {
      clearRehideTimer();
      rehideTimer = setTimeout(hideSystemBars, delay);
    };

    hideSystemBars();

    const appStateSubscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") scheduleHide();
    });

    const navigationSubscription = Platform.OS === "android"
      ? NavigationBar.addVisibilityListener(({ visibility }) => {
          if (visibility === "visible" && AppState.currentState === "active") {
            // Keep a short window for an intentional system-navigation tap,
            // then restore the full-screen composition promptly.
            scheduleHide(REHIDE_AFTER_SYSTEM_GESTURE_MS);
          }
        })
      : null;

    return () => {
      mounted = false;
      clearRehideTimer();
      appStateSubscription.remove();
      navigationSubscription?.remove();
    };
  }, []);
}
