"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Loads an HTMLImageElement for a src and tracks its natural dimensions.
 * Returns the element only after it has fully loaded.
 */
export function useImageSource(src: string | null) {
  const [el, setEl] = useState<HTMLImageElement | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  useEffect(() => {
    if (!src) {
      setEl(null);
      setDims({ w: 0, h: 0 });
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      setEl(img);
      setDims({ w: img.naturalWidth, h: img.naturalHeight });
    };
    img.onerror = () => {
      setEl(null);
    };
    img.src = src;
    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [src]);

  return { el, dims };
}

/**
 * Loads an HTMLVideoElement for a src. The element is hidden, looped, muted
 * during preview so it can be drawn into a canvas every frame.
 */
export function useVideoSource(src: string | null, loop = true) {
  const elRef = useRef<HTMLVideoElement | null>(null);
  const [el, setEl] = useState<HTMLVideoElement | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number; duration: number }>({
    w: 0,
    h: 0,
    duration: 0,
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!src) {
      if (elRef.current) {
        elRef.current.pause();
        elRef.current.src = "";
      }
      elRef.current = null;
      setEl(null);
      setDims({ w: 0, h: 0, duration: 0 });
      setError(null);
      return;
    }
    setError(null);
    setEl(null);
    const v = document.createElement("video");
    v.src = src;
    v.crossOrigin = "anonymous";
    v.muted = true;
    v.loop = loop;
    v.playsInline = true;
    v.preload = "auto";
    v.onloadedmetadata = () => {
      setDims({ w: v.videoWidth, h: v.videoHeight, duration: v.duration });
    };
    v.oncanplay = () => {
      if (v.error) return;
      setEl(v);
      v.play().catch(() => undefined);
    };
    // A decode failure can happen before or after `canplay`. Either way the
    // element is unusable, so drop it and surface the reason instead of
    // silently leaving a frozen (or missing) foreground.
    v.onerror = () => {
      setEl(null);
      setError(describeMediaError(v.error));
    };
    elRef.current = v;
    return () => {
      v.pause();
      v.removeAttribute("src");
      v.load();
      v.onloadedmetadata = null;
      v.oncanplay = null;
      v.onerror = null;
    };
  }, [src, loop]);

  return { el, dims, error };
}

function describeMediaError(err: MediaError | null): string {
  const detail = err?.message ? ` (${err.message})` : "";
  switch (err?.code) {
    case MediaError.MEDIA_ERR_DECODE:
      return (
        "Your browser couldn't decode this video: the file's video data is corrupted or " +
        "doesn't match its own headers. Re-export or re-record it from the original app, " +
        "then try again." + detail
      );
    case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
      return (
        "This video format or codec isn't supported by your browser. Try an H.264 MP4 or a WebM." +
        detail
      );
    default:
      return "The video failed to load." + detail;
  }
}
