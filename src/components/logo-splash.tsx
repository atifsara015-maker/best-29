import { useEffect, useRef, useState, type ReactNode } from "react";
import animationAsset from "@/assets/best29-logo-animation-v2.mp4.asset.json";
import { BRAND_LOGO_URL } from "@/lib/brand-logo";

type Phase = "loading" | "playing" | "fallback" | "exiting" | "done";

/** One splash per document opening; in-app navigation never restarts it. */
export function LogoSplash({ children }: { children: ReactNode }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const active = phase !== "done";

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPhase("fallback");
      return;
    }
    const video = videoRef.current;
    if (!video) return;
    // Muted inline playback is required by mobile autoplay policies.
    video.muted = true;
    void video.play().catch(() => {
      setPhase((current) => current === "loading" ? "fallback" : current);
    });
  }, []);

  useEffect(() => {
    if (phase === "done") return;
    if (phase === "fallback" || phase === "exiting") videoRef.current?.pause();
    const delay = phase === "loading" ? 4000 : phase === "playing" ? 12000 : phase === "fallback" ? 1200 : 450;
    const timer = window.setTimeout(() => {
      setPhase(phase === "loading" || phase === "playing" ? "fallback" : phase === "fallback" ? "exiting" : "done");
    }, delay);
    return () => window.clearTimeout(timer);
  }, [phase]);

  return (
    <>
      <div inert={active} aria-hidden={active ? true : undefined}>{children}</div>
      {active && (
        <div
          role="status"
          aria-label="Loading BEST29"
          className={`logo-splash ${phase === "exiting" ? "logo-splash-exiting" : ""}`}
        >
          {BRAND_LOGO_URL && (
            <img
              src={BRAND_LOGO_URL}
              alt="BEST29"
              className={`logo-splash-static ${phase === "playing" ? "invisible" : ""}`}
            />
          )}
          <video
            ref={videoRef}
            src={animationAsset.url}
            autoPlay
            muted
            playsInline
            preload="auto"
            aria-hidden="true"
            disablePictureInPicture
            className={`logo-splash-video ${phase === "playing" || phase === "exiting" ? "" : "invisible"}`}
            onPlaying={() => setPhase((current) => current === "loading" ? "playing" : current)}
            onEnded={() => setPhase((current) => current === "playing" ? "exiting" : current)}
            onError={() => setPhase((current) => current === "loading" || current === "playing" ? "fallback" : current)}
          />
        </div>
      )}
    </>
  );
}