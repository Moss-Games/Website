"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useLocale } from "./components/LocaleProvider";
import ButtonDrift from "./components/ButtonDrift";
import styles from "./components/NotFoundContent.module.css";

// Catches any uncaught error thrown while rendering a page of the public
// site (a Sanity outage that outlasted sanity/lib/fetch.js's retries, most
// likely), so visitors get the site's own look and a "Try again" button
// that re-renders just this segment, instead of Next's bare black "This
// page couldn't load". Renders inside the (site) layout, so MascotFrame
// and LocaleProvider are still there. Styling shared with the 404 page.
export default function SiteError({ error, retry }) {
  const { t } = useLocale();

  useEffect(() => {
    // The digest matches the "ERROR <digest>" line in Vercel's runtime logs.
    console.error(error);
  }, [error]);

  return (
    <div className={styles.page}>
      <Image className={styles.mascot} src="/images/logo.png" alt="" width={288} height={288} priority />
      <p className={styles.eyebrow}>500</p>
      <h1 className={styles.title}>{t("serverError.title")}</h1>
      <p className={styles.text}>{t("serverError.text")}</p>
      <div className={styles.actions}>
        <ButtonDrift>
          <button type="button" className={styles.primary} onClick={() => retry()}>
            {t("serverError.retry")}
          </button>
        </ButtonDrift>
        <Link href="/" className={styles.secondary}>
          {t("serverError.backToHome")}
        </Link>
      </div>
      {error?.digest && <p className={styles.text}>ERROR {error.digest}</p>}
    </div>
  );
}
