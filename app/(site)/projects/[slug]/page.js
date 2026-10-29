import Link from "next/link";
import { notFound } from "next/navigation";
import { PortableText } from "@portabletext/react";
import { getGame, getGames } from "@/lib/games";
import { parseSteamAppId, fetchSteamLiveStats } from "@/lib/steam";
import { imageUrl } from "@/sanity/lib/image";
import { imageSizeStyle } from "@/lib/imageSize";
import { getLocale, getTranslator } from "@/lib/i18n/server";
import { translateGame, getGameTranslation } from "@/lib/i18n/content-utils";
import { pageMetadata } from "@/lib/i18n/metadata";
import SteamWidget from "../../components/SteamWidget";
import Reveal from "../../components/Reveal";
import ScreenshotGallery from "../../components/ScreenshotGallery";
import ButtonDrift from "../../components/ButtonDrift";
import ZoomableImage from "../../components/ZoomableImage";
import TranslatedRichText from "../../components/TranslatedRichText";
import styles from "./page.module.css";

const SITE_URL = "https://www.mossgames.fr";

// Sanity encodes an image asset's intrinsic size in its ref, e.g.
// "image-abc123-1600x900-jpg" (pulled out here so next/image gets a real
// width/height, and correct aspect ratio, without a network round-trip).
// Same helper as app/(site)/news/[slug]/page.js's (kept local rather than
// shared since the two pages' image styling differs).
function imageDimensions(source) {
  const ref = source?.asset?._ref || "";
  const match = ref.match(/-(\d+)x(\d+)-/);
  if (!match) return { width: 1200, height: 675 };
  return { width: Number(match[1]), height: Number(match[2]) };
}

// Renders `image` blocks dropped inline into a game's description Portable
// Text (see the `description` field in sanity/schemaTypes/gameType.js):
// plain blocks render fine with PortableText's defaults, but non-text block
// types need an explicit component or they're silently skipped. Also what
// "Fetch from Steam" fills the description with, images included (see
// lib/steam.js's steamDescriptionToBlocks).
function createDescriptionComponents(t) {
  return {
    types: {
      image: ({ value }) => {
        const src = imageUrl(value, { width: 1200 });
        if (!src) return null;
        const { width, height } = imageDimensions(value);
        return (
          <figure className={styles.descriptionImageWrap} style={imageSizeStyle(value.size)}>
            <ZoomableImage
              className={styles.descriptionImage}
              src={src}
              fullSrc={imageUrl(value, { width: 2400 })}
              alt={value.alt || ""}
              width={width}
              height={height}
              sizes="(min-width: 60rem) 40rem, 100vw"
              enlargeLabel={t("common.enlargeImage")}
              closeLabel={t("common.close")}
            />
            {value.caption && <figcaption className={styles.descriptionImageCaption}>{value.caption}</figcaption>}
          </figure>
        );
      },
    },
  };
}

export async function generateStaticParams() {
  const games = await getGames();
  return games.map((game) => ({ slug: game.slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const [raw, locale] = await Promise.all([getGame(slug), getLocale()]);
  if (!raw) return {};
  const game = translateGame(raw, locale);
  // The route's own opengraph-image.js supplies the image.
  return pageMetadata({
    path: `/projects/${slug}`,
    locale,
    title: game.title,
    description: game.tagline || undefined,
  });
}

// Tag clouds (platforms/languages/genres) get a slight alternating tilt
// (a "scattered stickers" look, straightened out on hover) rather than a
// dry comma-joined list. See docs/DESIGN.md for the site's general "shake
// +grow on hover" motif (GameCard.module.css's cardHoverIn is the original).
function TagList({ label, items }) {
  if (!items.length) return null;
  return (
    <div className={styles.tagGroup}>
      <span className={styles.tagLabel}>{label}</span>
      <div className={styles.tagList}>
        {items.map((item, index) => (
          <span
            key={item}
            className={styles.tag}
            style={{
              "--tilt": `${(index % 2 === 0 ? -1 : 1) * 2}deg`,
              // Staggers the idle float (page.module.css's .tag) so a row
              // of chips drifts like scattered stickers, not one synced mass.
              "--float-delay": `${index * -0.45}s`,
            }}
          >
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}

export default async function GamePage({ params }) {
  const { slug } = await params;
  const locale = await getLocale();
  const t = getTranslator(locale);
  const descriptionComponents = createDescriptionComponents(t);
  const game = await getGame(slug);
  if (!game) notFound();
  // Overlays title/tagline/badges/features/systemRequirements with
  // lib/i18n/content.js's French copy when one exists (description, rich
  // text, is handled separately below via TranslatedRichText).
  const tg = translateGame(game, locale);
  const gameTranslation = locale === "fr" ? getGameTranslation(slug) : null;

  // Live price/reviews only apply to Steam listings (appId comes from the
  // same storeUrl the page's store button already links to, no separate
  // field, see sanity/schemaTypes/gameType.js for why that split was undone).
  const steamAppId = game.storeUrl ? parseSteamAppId(game.storeUrl) : null;
  const steamStats = steamAppId ? await fetchSteamLiveStats(steamAppId) : null;
  const isItchUrl = Boolean(game.storeUrl && game.storeUrl.includes("itch.io"));

  // No aggregateRating/review data exists, so this won't trigger a Google
  // rich card (price is free text, e.g. "Free to Play", too unreliable to
  // parse into a structured Offer), so left out rather than risk bad data.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: game.title,
    description: game.tagline || undefined,
    image: game.heroImage || undefined,
    url: `${SITE_URL}/projects/${slug}`,
    genre: game.genres.length > 0 ? game.genres : undefined,
    publisher: { "@id": `${SITE_URL}/#organization` },
  };

  return (
    <article className={styles.page}>
      <script
        type="application/ld+json"
        // game is CMS content, but every field here is plain text/URLs
        // serialized as JSON (no HTML is interpolated).
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {game.heroImage && (
        <div className={styles.headerWrap}>
          <ZoomableImage
            className={styles.header}
            buttonClassName={styles.headerButton}
            src={game.heroImage}
            alt={game.heroAlt || game.title}
            fill
            priority
            sizes="100vw"
            enlargeLabel={t("common.enlargeImage")}
            closeLabel={t("common.close")}
          />
        </div>
      )}

      <div className={styles.body}>
        <Link href="/" className={styles.backLink}>
          {t("common.back")}
        </Link>

        <h1 className={styles.title}>{tg.title}</h1>
        {tg.tagline && <p className={styles.tagline}>{tg.tagline}</p>}

        {/* Below ~60rem this just stacks in source order (sidebar bits
            first, so the CTA stays above the fold on mobile); past that,
            .layout switches to a row and .sidebar's `order` moves it to
            the right, see page.module.css. */}
        <div className={styles.layout}>
          <div className={styles.sidebar}>
            {game.storeUrl && (
              <ButtonDrift>
                <a
                  className={`${styles.storeButton} ${steamAppId ? styles.steamButton : ""} ${isItchUrl ? styles.itchButton : ""}`}
                  href={game.storeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {steamAppId && (
                    <svg className={styles.steamIcon} viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                      <path
                        fill="currentColor"
                        d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.188.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.605 0 11.979 0zM7.54 18.21l-1.473-.61c.262.543.714.999 1.314 1.25 1.297.539 2.793-.076 3.332-1.375.263-.63.264-1.319.005-1.949s-.75-1.121-1.377-1.383c-.624-.26-1.29-.249-1.878-.03l1.523.63c.956.4 1.409 1.5 1.009 2.455-.397.957-1.497 1.41-2.454 1.012H7.54zm11.415-9.303c0-1.662-1.353-3.015-3.015-3.015-1.665 0-3.015 1.353-3.015 3.015 0 1.665 1.35 3.015 3.015 3.015 1.663 0 3.015-1.35 3.015-3.015zm-5.273-.005c0-1.252 1.013-2.266 2.265-2.266 1.249 0 2.266 1.014 2.266 2.266 0 1.251-1.017 2.265-2.266 2.265-1.253 0-2.265-1.014-2.265-2.265z"
                      />
                    </svg>
                  )}
                  {isItchUrl && (
                    <svg className={styles.itchIcon} viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                      <path
                        fill="currentColor"
                        d="M3.13 1.338C2.08 1.96.02 4.328 0 4.95v1.03c0 1.303 1.22 2.45 2.325 2.45 1.33 0 2.436-1.102 2.436-2.41 0 1.308 1.07 2.41 2.4 2.41 1.328 0 2.362-1.102 2.362-2.41 0 1.308 1.137 2.41 2.466 2.41h.024c1.33 0 2.466-1.102 2.466-2.41 0 1.308 1.034 2.41 2.363 2.41 1.33 0 2.4-1.102 2.4-2.41 0 1.308 1.106 2.41 2.435 2.41C22.78 8.43 24 7.282 24 5.98V4.95c-.02-.62-2.082-2.99-3.13-3.612-3.253-.114-5.508-.134-8.87-.133-3.362 0-7.945.053-8.87.133zm6.376 6.477a2.74 2.74 0 0 1-.468.602c-.5.49-1.19.795-1.947.795a2.786 2.786 0 0 1-1.95-.795c-.182-.178-.32-.37-.446-.59-.127.222-.303.412-.486.59a2.788 2.788 0 0 1-1.95.795c-.092 0-.187-.025-.264-.052-.107 1.113-.152 2.176-.168 2.95v.005l-.006 1.167c.02 2.334-.23 7.564 1.03 8.85 1.952.454 5.545.662 9.15.663 3.605 0 7.198-.21 9.15-.664 1.26-1.284 1.01-6.514 1.03-8.848l-.006-1.167v-.004c-.016-.775-.06-1.838-.168-2.95-.077.026-.172.052-.263.052a2.788 2.788 0 0 1-1.95-.795c-.184-.178-.36-.368-.486-.59-.127.22-.265.412-.447.59a2.786 2.786 0 0 1-1.95.794c-.76 0-1.446-.303-1.948-.793a2.74 2.74 0 0 1-.468-.602 2.738 2.738 0 0 1-.463.602 2.787 2.787 0 0 1-1.95.794h-.16a2.787 2.787 0 0 1-1.95-.793 2.738 2.738 0 0 1-.464-.602zm-2.004 2.59v.002c.795.002 1.5 0 2.373.953.687-.072 1.406-.108 2.125-.107.72 0 1.438.035 2.125.107.873-.953 1.578-.95 2.372-.953.376 0 1.876 0 2.92 2.934l1.123 4.028c.832 2.995-.266 3.068-1.636 3.07-2.03-.075-3.156-1.55-3.156-3.025-1.124.184-2.436.276-3.748.277-1.312 0-2.624-.093-3.748-.277 0 1.475-1.125 2.95-3.156 3.026-1.37-.004-2.468-.077-1.636-3.072l1.122-4.027c1.045-2.934 2.545-2.934 2.92-2.934zM12 12.714c-.002.002-2.14 1.964-2.523 2.662l1.4-.056v1.22c0 .056.56.033 1.123.007.562.026 1.124.05 1.124-.008v-1.22l1.4.055C14.138 14.677 12 12.713 12 12.713z"
                      />
                    </svg>
                  )}
                  {steamAppId ? t("projectPage.viewOnSteam") : isItchUrl ? t("projectPage.viewOnItch") : game.storeLabel}
                </a>
              </ButtonDrift>
            )}

            {steamStats && (
              <SteamWidget
                stats={steamStats}
                ofLabel={t("common.of")}
                reviewsLabel={t("common.reviews")}
                freeToPlayLabel={t("common.freeToPlay")}
                locale={locale}
              />
            )}

            {(game.releaseDate || (game.price && !steamAppId)) && (
              <dl className={styles.metaGrid}>
                {game.releaseDate && (
                  <div>
                    <dt>{t("projectPage.releaseDate")}</dt>
                    <dd>{tg.releaseDate}</dd>
                  </div>
                )}
                {game.price && !steamAppId && (
                  <div>
                    <dt>{t("projectPage.price")}</dt>
                    <dd>{game.price === "Free to Play" ? t("common.freeToPlay") : game.price}</dd>
                  </div>
                )}
              </dl>
            )}

            <div className={styles.tagGroups}>
              {/* Steam's own store page already shows platform support
                  (redundant here, and this site can't keep it in sync with
                  Steam anyway). */}
              {!steamAppId && <TagList label={t("projectPage.platforms")} items={game.platforms} />}
              <TagList label={t("projectPage.genres")} items={tg.genres} />
              <TagList label={t("projectPage.languages")} items={tg.languages} />
            </div>
          </div>

          <div className={styles.main}>
            {game.trailer && (
              <Reveal>
                <video
                  className={styles.trailer}
                  controls
                  poster={game.trailerPoster || undefined}
                  src={game.trailer}
                />
              </Reveal>
            )}

            {!game.trailer && game.trailerYoutubeUrl && (
              <Reveal>
                <iframe
                  className={`${styles.trailer} ${styles.trailerYoutube}`}
                  src={game.trailerYoutubeUrl}
                  title={`${tg.title} trailer`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              </Reveal>
            )}

            {game.description && (
              <Reveal>
                <div className={styles.description}>
                  {gameTranslation?.description ? (
                    <TranslatedRichText
                      entries={gameTranslation.description}
                      mediaBlocks={game.description.filter((block) => block._type !== "block")}
                      renderMedia={(block) => descriptionComponents.types[block._type]?.({ value: block })}
                    />
                  ) : (
                    <PortableText value={game.description} components={descriptionComponents} />
                  )}
                </div>
              </Reveal>
            )}

            {tg.features.length > 0 && (
              <Reveal>
                <section>
                  <h2 className={styles.sectionTitle}>{t("projectPage.features")}</h2>
                  <ul className={styles.featureList}>
                    {tg.features.map((feature) => (
                      <li key={feature}>{feature}</li>
                    ))}
                  </ul>
                </section>
              </Reveal>
            )}

            {game.screenshots.length > 0 && (
              <Reveal>
                <section>
                  <h2 className={styles.sectionTitle}>{t("projectPage.screenshots")}</h2>
                  <ScreenshotGallery
                    screenshots={game.screenshots}
                    alts={game.screenshotAlts}
                    title={tg.title}
                    screenshotLabel={t("common.screenshot")}
                    closeLabel={t("common.close")}
                    prevLabel={t("common.previousImage")}
                    nextLabel={t("common.nextImage")}
                  />
                </section>
              </Reveal>
            )}

            {tg.systemRequirements && (
              <Reveal>
                <section>
                  <h2 className={styles.sectionTitle}>{t("projectPage.systemRequirements")}</h2>
                  <pre className={styles.systemRequirements}>
                    {tg.systemRequirements}
                  </pre>
                </section>
              </Reveal>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
