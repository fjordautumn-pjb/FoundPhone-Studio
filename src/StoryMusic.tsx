import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

export const storyTrackId = "netease-song-yintian";
type PlaybackStatus = "waiting" | "playing" | "paused" | "finished" | "error";
type StoryMusic = {
  status: PlaybackStatus;
  playing: boolean;
  progress: number;
  play: () => void;
  toggle: () => void;
  seek: (percent: number) => void;
  restart: () => void;
};
const Context = createContext<StoryMusic | null>(null);
export const useStoryMusic = () => useContext(Context);

// One audio element lives above the virtual phone's app windows, so opening,
// closing, or switching apps never starts another copy of the song.
export function StoryMusicProvider({
  enabled,
  finished,
  children,
}: {
  enabled: boolean;
  finished: boolean;
  children: ReactNode;
}) {
  const element = useRef<HTMLAudioElement>(null);
  const wanted = useRef(true);
  const [status, setStatus] = useState<PlaybackStatus>("waiting");
  const [progress, setProgress] = useState(0);
  const play = useCallback(() => {
    const audio = element.current;
    if (!audio || finished || !enabled) return;
    wanted.current = true;
    if (!audio.paused) return;
    setStatus("waiting");
    void audio.play().catch((error: unknown) => {
      if (!wanted.current) return;
      const name = error instanceof DOMException ? error.name : "";
      if (name === "AbortError") return;
      setStatus(name === "NotAllowedError" ? "waiting" : "error");
    });
  }, [enabled, finished]);
  const toggle = () => {
    const audio = element.current;
    if (!audio || finished) return;
    if (audio.paused) {
      play();
    } else {
      wanted.current = false;
      audio.pause();
      setStatus("paused");
    }
  };
  const seek = (percent: number) => {
    const audio = element.current;
    if (!audio || !Number.isFinite(audio.duration) || finished) return;
    audio.currentTime = Math.max(0, Math.min(1, percent / 100)) * audio.duration;
    setProgress(percent);
  };

  useEffect(() => {
    const audio = element.current;
    if (!enabled || !audio) return;
    if (finished) {
      wanted.current = false;
      audio.pause();
      setStatus("finished");
      return;
    }
    // Autoplay works where permitted; where it is blocked, the first real
    // tap, swipe or keyboard interaction is the allowed activation.
    // Explicit player controls are excluded so the user can always pause.
    play();
    const activate = (event: Event) => {
      if (
        wanted.current &&
        audio.paused &&
        !(event.target instanceof Element &&
          event.target.closest("[data-story-music-control]"))
      ) play();
    };
    const events = ["click", "pointerup", "touchend", "keydown"];
    events.forEach((name) => document.addEventListener(name, activate, true));
    return () => {
      events.forEach((name) => document.removeEventListener(name, activate, true));
      audio.pause();
    };
  }, [enabled, finished, play]);

  const current: StoryMusic | null = enabled
    ? {
        status: finished ? "finished" : status,
        playing: !finished && status === "playing",
        progress,
        play,
        toggle,
        seek,
        restart: () => seek(0),
      }
    : null;
  return (
    <Context.Provider value={current}>
      {enabled && (
        <audio
          ref={element}
          data-story-background-music
          src={import.meta.env.BASE_URL + "media/new-year-background.mp3"}
          loop
          preload="auto"
          hidden
          onPlaying={() => {
            if (wanted.current && !finished) setStatus("playing");
            else element.current?.pause();
          }}
          onPause={() => {
            if (!wanted.current && !finished) setStatus("paused");
          }}
          onTimeUpdate={(e) => {
            const audio = e.currentTarget;
            if (Number.isFinite(audio.duration) && audio.duration > 0)
              setProgress((audio.currentTime / audio.duration) * 100);
          }}
          onError={() => {
            if (!finished) setStatus("error");
          }}
        />
      )}
      {children}
    </Context.Provider>
  );
}
