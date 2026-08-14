import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioPlayer,
} from "expo-audio";
import { Platform } from "react-native";

const MENU_BGM = require("../../assets/generated/audio/active/menu_sky_before_homeroom_v1.mp3");
const GAMEPLAY_BGM = require("../../assets/generated/audio/active/school_day_full_band_v3.mp3");
const TYPING_TICK = require("../../assets/generated/audio/typing_tick.wav");

export type BgmTrack = "menu" | "gameplay";
export type AudioOperation =
  | "preload"
  | "play_bgm"
  | "switch_bgm"
  | "stop_bgm"
  | "typing_tick";

export interface GameAudioOptions {
  /** Backward-compatible default applied to both BGM tracks. */
  bgmVolume?: number;
  menuBgmVolume?: number;
  gameplayBgmVolume?: number;
  typingVolume?: number;
  minTypingIntervalMs?: number;
  onError?: (operation: AudioOperation, error: unknown) => void;
}

export interface GameAudioController {
  /** Loads both original BGM tracks, the typing sound, and the audio session. */
  preload(): Promise<boolean>;
  /** Switches to a loop without allowing the two BGM players to overlap. */
  playBgm(track?: BgmTrack): Promise<boolean>;
  playMenuBgm(): Promise<boolean>;
  playGameplayBgm(): Promise<boolean>;
  /** Pauses playback while remembering which track should resume. */
  pauseBgm(): void;
  resumeBgm(): Promise<boolean>;
  /** Stops both BGM players and returns them to the beginning. */
  stopBgm(): Promise<void>;
  /** Restarts the short type tick, with an internal anti-spam limiter. */
  playTypingTick(): boolean;
  /** Cancels queued tick restarts and immediately silences the current tick. */
  stopTypingTick(): void;
  setMuted(muted: boolean): void;
  setVolumes(volumes: {
    bgm?: number;
    menuBgm?: number;
    gameplayBgm?: number;
    typing?: number;
  }): void;
  /** Frees native/web player resources. A later preload recreates them. */
  unload(): void;
  isReady(): boolean;
}

const clampVolume = (value: number) => Math.max(0, Math.min(1, value));
const TRANSITION_STEPS = 6;
const TRANSITION_STEP_MS = 34;

const wait = (milliseconds: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

export function createGameAudioController(options: GameAudioOptions = {}): GameAudioController {
  let menuPlayer: AudioPlayer | null = null;
  let gameplayPlayer: AudioPlayer | null = null;
  let typingPlayer: AudioPlayer | null = null;
  let preloadPromise: Promise<boolean> | null = null;
  let generation = 0;
  let bgmSwitchRequest = 0;
  let muted = false;
  const sharedBgmVolume = options.bgmVolume ?? 0.3;
  let menuBgmVolume = clampVolume(options.menuBgmVolume ?? sharedBgmVolume * 0.82);
  let gameplayBgmVolume = clampVolume(options.gameplayBgmVolume ?? sharedBgmVolume);
  let typingVolume = clampVolume(options.typingVolume ?? 0.24);
  const minTypingIntervalMs = Math.max(30, options.minTypingIntervalMs ?? 42);
  let lastTypingTickAt = Number.NEGATIVE_INFINITY;
  let typingRequest = 0;
  let typingSilenceTimer: ReturnType<typeof setTimeout> | null = null;
  let desiredTrack: BgmTrack | null = null;
  let activeTrack: BgmTrack | null = null;
  let bgmPlaying = false;
  let pendingPlayAfterPreload: BgmTrack | null = null;
  let transitionTarget: BgmTrack | null = null;
  let transitionPromise: Promise<boolean> | null = null;
  const guardedWebMedia = new WeakSet<object>();

  const report = (operation: AudioOperation, error: unknown) => {
    options.onError?.(operation, error);
    if (__DEV__ && !options.onError) {
      console.warn(`[audio:${operation}]`, error);
    }
  };

  const isExpectedWebPlaybackInterruption = (error: unknown): boolean =>
    Boolean(
      error &&
        typeof error === "object" &&
        "name" in error &&
        error.name === "AbortError",
    );

  /**
   * expo-audio's web player intentionally exposes a void play() API, but its
   * implementation calls HTMLMediaElement.play() without observing the
   * returned Promise. A rapid route/BGM change can pause or reload that media
   * element before playback starts, producing an otherwise-unhandled
   * AbortError. Attach a rejection handler to the exact Promise created by
   * expo-audio while leaving the native AudioPlayer path untouched.
   */
  const guardWebPlaybackPromise = (
    player: AudioPlayer,
    operation: AudioOperation,
  ) => {
    if (Platform.OS !== "web" || typeof HTMLMediaElement === "undefined") return;

    // `media` is private in expo-audio's TypeScript declaration, but it is a
    // normal property of AudioPlayerWeb at runtime in SDK 54. Feature-detect it
    // so a future implementation can safely fall back to the original player.
    const media = (player as unknown as { media?: HTMLMediaElement }).media;
    if (!media || guardedWebMedia.has(media)) return;

    const originalPlay = media.play.bind(media);
    media.play = () => {
      const playback = originalPlay();
      void playback.catch((error: unknown) => {
        // play -> pause/load is normal during our fade/route cancellation.
        // Real playback failures (for example autoplay denial) stay visible.
        if (!isExpectedWebPlaybackInterruption(error)) report(operation, error);
      });
      return playback;
    };
    guardedWebMedia.add(media);
  };

  const playerFor = (track: BgmTrack): AudioPlayer | null =>
    track === "menu" ? menuPlayer : gameplayPlayer;

  const volumeFor = (track: BgmTrack): number =>
    track === "menu" ? menuBgmVolume : gameplayBgmVolume;

  const setPlayerVolume = (player: AudioPlayer | null, volume: number) => {
    if (!player) return;
    try {
      player.volume = muted ? 0 : clampVolume(volume);
    } catch (error) {
      report("switch_bgm", error);
    }
  };

  const applyVolumes = () => {
    setPlayerVolume(menuPlayer, activeTrack === "menu" ? menuBgmVolume : 0);
    setPlayerVolume(gameplayPlayer, activeTrack === "gameplay" ? gameplayBgmVolume : 0);
    if (typingPlayer) {
      typingPlayer.volume = muted ? 0 : typingVolume;
    }
  };

  const stopTypingTick = () => {
    // Invalidate the latest seek promise before pausing. A seek queued by an
    // earlier character is then unable to call play() after typing has ended.
    typingRequest += 1;
    if (typingSilenceTimer) {
      clearTimeout(typingSilenceTimer);
      typingSilenceTimer = null;
    }
    try {
      if (typingPlayer) {
        if (Platform.OS === "web") {
          // Muting avoids an unhandled AbortError from expo-audio's web play
          // wrapper while still guaranteeing that a trailing tick is silent.
          typingPlayer.volume = 0;
        } else {
          typingPlayer.pause();
        }
      }
    } catch (error) {
      report("typing_tick", error);
    }
  };

  const armTypingSilenceGuard = () => {
    if (typingSilenceTimer) clearTimeout(typingSilenceTimer);
    typingSilenceTimer = setTimeout(
      stopTypingTick,
      Math.max(72, minTypingIntervalMs + 24),
    );
  };

  const pauseAndRewind = async (player: AudioPlayer | null) => {
    if (!player) return;
    try {
      player.pause();
      await player.seekTo(0);
    } catch (error) {
      report("stop_bgm", error);
    }
  };

  const startImmediately = (track: BgmTrack): boolean => {
    const target = playerFor(track);
    if (!target) return false;
    const other = playerFor(track === "menu" ? "gameplay" : "menu");
    try {
      // Safety boundary: the inactive loop is paused before the requested one
      // starts, so even a rapid screen change cannot stack two BGM loops.
      other?.pause();
      setPlayerVolume(other, 0);
      target.loop = true;
      setPlayerVolume(target, volumeFor(track));
      target.play();
      activeTrack = track;
      bgmPlaying = true;
      return true;
    } catch (error) {
      activeTrack = null;
      bgmPlaying = false;
      report("play_bgm", error);
      return false;
    }
  };

  const transitionTo = async (track: BgmTrack): Promise<boolean> => {
    const request = ++bgmSwitchRequest;
    const target = playerFor(track);
    if (!target) return false;

    if (activeTrack === track) {
      try {
        target.loop = true;
        setPlayerVolume(target, volumeFor(track));
        target.play();
        bgmPlaying = true;
        return true;
      } catch (error) {
        bgmPlaying = false;
        report("play_bgm", error);
        return false;
      }
    }

    const outgoingTrack = activeTrack;
    const outgoing = outgoingTrack ? playerFor(outgoingTrack) : null;
    if (!outgoing) {
      // Keep the very first play in the same JavaScript turn as the user's
      // button press. Awaiting even an already-resolved promise here loses the
      // browser's media-activation token and rejects play().
      return request === bgmSwitchRequest && desiredTrack === track
        ? startImmediately(track)
        : false;
    }
    if (!bgmPlaying) {
      // The inactive player was already paused by pauseBgm/startImmediately.
      // Starting synchronously preserves the browser gesture; rewinding can be
      // deferred until a real track switch/stop where autoplay is irrelevant.
      return request === bgmSwitchRequest && desiredTrack === track
        ? startImmediately(track)
        : false;
    }

    // A short fade-to-silence followed by fade-in is used instead of a true
    // crossfade: it sounds smooth while guaranteeing the two loops never play
    // at the same time.
    const outgoingStartVolume = volumeFor(outgoingTrack!);
    for (let step = 1; step <= TRANSITION_STEPS; step += 1) {
      await wait(TRANSITION_STEP_MS);
      if (request !== bgmSwitchRequest || desiredTrack !== track) return false;
      setPlayerVolume(outgoing, outgoingStartVolume * (1 - step / TRANSITION_STEPS));
    }

    await pauseAndRewind(outgoing);
    if (request !== bgmSwitchRequest || desiredTrack !== track) return false;

    try {
      target.loop = true;
      setPlayerVolume(target, 0);
      target.play();
      activeTrack = track;
      bgmPlaying = true;
    } catch (error) {
      activeTrack = null;
      bgmPlaying = false;
      report("switch_bgm", error);
      return false;
    }

    const targetVolume = volumeFor(track);
    for (let step = 1; step <= TRANSITION_STEPS; step += 1) {
      await wait(TRANSITION_STEP_MS);
      if (request !== bgmSwitchRequest || desiredTrack !== track) return false;
      setPlayerVolume(target, targetVolume * (step / TRANSITION_STEPS));
    }
    return true;
  };

  const requestTransition = (track: BgmTrack): Promise<boolean> => {
    if (transitionTarget === track && transitionPromise) return transitionPromise;

    const nextTransition = transitionTo(track);
    transitionTarget = track;
    transitionPromise = nextTransition;
    void nextTransition.finally(() => {
      if (transitionPromise === nextTransition) {
        transitionPromise = null;
        transitionTarget = null;
      }
    });
    return nextTransition;
  };

  const preload = async (): Promise<boolean> => {
    if (menuPlayer && gameplayPlayer && typingPlayer) return true;
    if (preloadPromise) return preloadPromise;

    const requestedGeneration = generation;
    let pending!: Promise<boolean>;
    pending = (async () => {
      let nextMenu: AudioPlayer | null = null;
      let nextGameplay: AudioPlayer | null = null;
      let nextTyping: AudioPlayer | null = null;
      try {
        await setAudioModeAsync({
          allowsRecording: false,
          interruptionMode: "mixWithOthers",
          playsInSilentMode: true,
          shouldPlayInBackground: false,
          shouldRouteThroughEarpiece: false,
        });

        nextMenu = createAudioPlayer(MENU_BGM, {
          downloadFirst: true,
          keepAudioSessionActive: true,
          updateInterval: 1000,
        });
        nextGameplay = createAudioPlayer(GAMEPLAY_BGM, {
          downloadFirst: true,
          keepAudioSessionActive: true,
          updateInterval: 1000,
        });
        nextTyping = createAudioPlayer(TYPING_TICK, {
          downloadFirst: true,
          keepAudioSessionActive: true,
          updateInterval: 1000,
        });

        guardWebPlaybackPromise(nextMenu, "play_bgm");
        guardWebPlaybackPromise(nextGameplay, "switch_bgm");
        guardWebPlaybackPromise(nextTyping, "typing_tick");

        if (requestedGeneration !== generation) {
          nextMenu.remove();
          nextGameplay.remove();
          nextTyping.remove();
          return false;
        }

        nextMenu.loop = true;
        nextGameplay.loop = true;
        menuPlayer = nextMenu;
        gameplayPlayer = nextGameplay;
        typingPlayer = nextTyping;
        nextMenu = null;
        nextGameplay = null;
        nextTyping = null;
        applyVolumes();

        const pendingTrack = pendingPlayAfterPreload;
        if (pendingTrack && desiredTrack === pendingTrack) {
          pendingPlayAfterPreload = null;
          startImmediately(pendingTrack);
        }
        return true;
      } catch (error) {
        nextMenu?.remove();
        nextGameplay?.remove();
        nextTyping?.remove();
        report("preload", error);
        return false;
      } finally {
        if (preloadPromise === pending) preloadPromise = null;
      }
    })();

    preloadPromise = pending;
    return pending;
  };

  const playBgm = async (track: BgmTrack = "gameplay"): Promise<boolean> => {
    desiredTrack = track;

    // Keep an already-loaded first play synchronous as far as expo-audio is
    // concerned. This matters for the user's first tap on the web.
    if (menuPlayer && gameplayPlayer && typingPlayer) {
      return requestTransition(track);
    }

    pendingPlayAfterPreload = track;
    const ready = await preload();
    if (!ready || desiredTrack !== track) return false;
    if (activeTrack === track && bgmPlaying) return true;
    pendingPlayAfterPreload = null;
    return requestTransition(track);
  };

  return {
    preload,
    playBgm,
    playMenuBgm: () => playBgm("menu"),
    playGameplayBgm: () => playBgm("gameplay"),

    pauseBgm() {
      bgmSwitchRequest += 1;
      transitionTarget = null;
      transitionPromise = null;
      pendingPlayAfterPreload = null;
      bgmPlaying = false;
      try {
        menuPlayer?.pause();
        gameplayPlayer?.pause();
      } catch (error) {
        report("stop_bgm", error);
      }
    },

    async resumeBgm() {
      return desiredTrack ? playBgm(desiredTrack) : false;
    },

    async stopBgm() {
      bgmSwitchRequest += 1;
      transitionTarget = null;
      transitionPromise = null;
      desiredTrack = null;
      activeTrack = null;
      pendingPlayAfterPreload = null;
      bgmPlaying = false;
      await Promise.all([pauseAndRewind(menuPlayer), pauseAndRewind(gameplayPlayer)]);
      applyVolumes();
    },

    playTypingTick() {
      const player = typingPlayer;
      const now = Date.now();
      if (!player || muted) return false;

      player.volume = typingVolume;
      armTypingSilenceGuard();
      if (now - lastTypingTickAt < minTypingIntervalMs) return false;

      lastTypingTickAt = now;
      const request = ++typingRequest;
      void player
        .seekTo(0)
        .then(() => {
          if (request === typingRequest && player === typingPlayer && !muted) {
            player.play();
          }
        })
        .catch((error: unknown) => report("typing_tick", error));
      return true;
    },

    stopTypingTick,

    setMuted(nextMuted) {
      muted = nextMuted;
      if (muted) stopTypingTick();
      applyVolumes();
    },

    setVolumes(volumes) {
      if (volumes.bgm !== undefined) {
        menuBgmVolume = clampVolume(volumes.bgm);
        gameplayBgmVolume = clampVolume(volumes.bgm);
      }
      if (volumes.menuBgm !== undefined) {
        menuBgmVolume = clampVolume(volumes.menuBgm);
      }
      if (volumes.gameplayBgm !== undefined) {
        gameplayBgmVolume = clampVolume(volumes.gameplayBgm);
      }
      if (volumes.typing !== undefined) {
        typingVolume = clampVolume(volumes.typing);
      }
      applyVolumes();
    },

    unload() {
      generation += 1;
      bgmSwitchRequest += 1;
      transitionTarget = null;
      transitionPromise = null;
      stopTypingTick();
      preloadPromise = null;
      pendingPlayAfterPreload = null;
      desiredTrack = null;
      activeTrack = null;
      bgmPlaying = false;
      for (const [player, operation] of [
        [menuPlayer, "stop_bgm"],
        [gameplayPlayer, "stop_bgm"],
        [typingPlayer, "typing_tick"],
      ] as const) {
        try {
          player?.pause();
          player?.remove();
        } catch (error) {
          report(operation, error);
        }
      }
      menuPlayer = null;
      gameplayPlayer = null;
      typingPlayer = null;
    },

    isReady() {
      return Boolean(menuPlayer && gameplayPlayer && typingPlayer);
    },
  };
}
