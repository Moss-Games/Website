"use client";

import { useCallback, useState } from "react";
import Image from "next/image";
import { isGifUrl } from "@/lib/isGifUrl";
import Lightbox from "./Lightbox";
import styles from "./ZoomableImage.module.css";

// A single image that opens the shared full-screen Lightbox (see
// Lightbox.js) on click: used for the standalone images in news post
// bodies and game descriptions, and the game page's hero. `fullSrc` is an
// optional higher-resolution URL for the opened view (defaults to `src`).
// Any extra props (width/height/fill/sizes/priority/className) go straight
// to next/image.
export default function ZoomableImage({
  src,
  fullSrc,
  alt = "",
  enlargeLabel = "Enlarge image",
  closeLabel = "Close",
  buttonClassName = "",
  ...imageProps
}) {
  const [open, setOpen] = useState(null);
  const close = useCallback(() => setOpen(null), []);
  const noop = useCallback(() => {}, []);

  return (
    <>
      <button
        type="button"
        className={`${styles.button} ${buttonClassName}`}
        onClick={() => setOpen(0)}
        aria-label={`${enlargeLabel}${alt ? `: ${alt}` : ""}`}
      >
        <Image src={src} unoptimized={isGifUrl(src)} alt={alt} {...imageProps} />
      </button>

      <Lightbox
        images={[fullSrc || src]}
        alts={[alt]}
        openIndex={open}
        onClose={close}
        onPrev={noop}
        onNext={noop}
        altPrefix={alt || enlargeLabel}
        closeLabel={closeLabel}
      />
    </>
  );
}
