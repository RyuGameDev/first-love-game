import { useEffect, useRef } from "react";
import { AppState } from "react-native";

import {
  createGameAudioController,
  type GameAudioController,
  type GameAudioOptions,
} from "./GameAudioController";

/**
 * Own this hook once near the app root, then select menu/gameplay BGM from the
 * current screen context. Local files preload on mount. Native playback can
 * begin with the opening screen; web playback may still need a user gesture.
 * Backgrounding pauses both loops and foregrounding resumes the last context.
 */
export function useGameAudio(options?: GameAudioOptions): GameAudioController {
  const controllerRef = useRef<GameAudioController | null>(null);

  if (!controllerRef.current) {
    controllerRef.current = createGameAudioController(options);
  }

  const controller = controllerRef.current;

  useEffect(() => {
    void controller.preload();
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void controller.resumeBgm();
      } else {
        controller.pauseBgm();
      }
    });
    return () => {
      subscription.remove();
      controller.unload();
    };
  }, [controller]);

  return controller;
}
