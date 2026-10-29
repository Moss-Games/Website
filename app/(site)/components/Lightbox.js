"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { isGifUrl } from "@/lib/isGifUrl";
import styles from "./Lightbox.module.css";

// Fullscreen image viewer, shared by ScreenshotGallery (game page) and
// PostMosaic (news post body's mosaic block), which each own their own grid
// markup and open/index state, but want identical overlay/keyboard/swipe
// behavior once an image is opened. `images` is a plain array of src
// strings; `alts` (same order) holds each one's CMS alt text, and
// `altPrefix` becomes "<altPrefix> N" for any slide without one.
export default function Lightbox({
  images,
  alts = [],
  openIndex,
  onClose,
  onPrev,
  onNext,
  altPrefix,
  closeLabel = "Close",
  prevLabel = "Previous image",
  nextLabel = "Next image",
  zoomLabel = "Zoom",
}) {
  useEffect(() => {
    if (openIndex === null) return;

    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
      else if (event.key === "ArrowLeft") onPrev();
      else if (event.key === "ArrowRight") onNext();
    };
    document.addEventListener("keydown", onKeyDown);

    // Lock background scroll while the lightbox is open.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [openIndex, onClose, onPrev, onNext]);

  if (openIndex === null) return null;

  const src = images[openIndex];

  return createPortal(
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-label={altPrefix}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <button type="button" className={styles.close} onClick={onClose} aria-label={closeLabel}>
        ×
      </button>

      {images.length > 1 && (
        <button type="button" className={`${styles.nav} ${styles.prev}`} onClick={onPrev} aria-label={prevLabel}>
          ‹
        </button>
      )}

      <ZoomableStage
        key={src}
        src={src}
        alt={alts[openIndex] || `${altPrefix} ${openIndex + 1}`}
        onPrev={onPrev}
        onNext={onNext}
        zoomLabel={zoomLabel}
      />

      {images.length > 1 && (
        <button type="button" className={`${styles.nav} ${styles.next}`} onClick={onNext} aria-label={nextLabel}>
          ›
        </button>
      )}

      {images.length > 1 && (
        <p className={styles.counter}>
          {openIndex + 1} / {images.length}
        </p>
      )}
    </div>,
    document.body
  );
}

// The opened image itself. Click/tap toggles a 2.5x zoom centered on the
// click point; while zoomed, moving the mouse pans (hover) and swiping no
// longer changes image. Keyed by src in Lightbox so every slide starts
// un-zoomed.
function ZoomableStage({ src, alt, onPrev, onNext, zoomLabel }) {
  const [zoom, setZoom] = useState(null); // null, or the transform-origin {x, y} in %
  const touchStartX = useRef(null);

  const originFrom = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 100,
      y: ((event.clientY - rect.top) / rect.height) * 100,
    };
  };

  const onTouchStart = (event) => {
    touchStartX.current = event.touches[0].clientX;
  };
  const onTouchEnd = (event) => {
    if (touchStartX.current === null) return;
    const delta = event.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    // Ignore small drags/taps (only treat a real swipe as navigation), and
    // don't navigate while zoomed in.
    if (zoom || Math.abs(delta) < 40) return;
    if (delta > 0) onPrev();
    else onNext();
  };

  return (
    <div
      className={`${styles.imageWrap} ${zoom ? styles.zoomed : styles.zoomable}`}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onClick={(event) => setZoom((current) => (current ? null : originFrom(event)))}
      onMouseMove={(event) => zoom && setZoom(originFrom(event))}
      role="button"
      tabIndex={0}
      aria-label={zoomLabel}
      aria-pressed={Boolean(zoom)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          setZoom((current) => (current ? null : { x: 50, y: 50 }));
        }
      }}
    >
      <Image
        src={src}
        unoptimized={isGifUrl(src)}
        alt={alt}
        fill
        sizes="90vw"
        className={styles.fullImage}
        style={zoom ? { transform: "scale(2.5)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
        priority
      />
    </div>
  );
}
