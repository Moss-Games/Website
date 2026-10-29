import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PortableText } from "@portabletext/react";
import { getNewsPost, firstSentence } from "@/lib/news";
import { imageUrl } from "@/sanity/lib/image";
import { isGifUrl } from "@/lib/isGifUrl";
import { imageSizeStyle } from "@/lib/imageSize";
import { getLocale, getTranslator } from "@/lib/i18n/server";
import { translateGame, translatePostSummary, getPostTranslation } from "@/lib/i18n/content-utils";
import { pageMetadata } from "@/lib/i18n/metadata";
import GameCard from "../../components/GameCard";
import PostCarousel from "../../components/PostCarousel";
import PostMosaic from "../../components/PostMosaic";
import ZoomableImage from "../../components/ZoomableImage";
import TranslatedRichText from "../../components/TranslatedRichText";
import styles from "./page.module.css";

const SITE_URL = "https://www.mossgames.fr";

// Sanity encodes an image asset's intrinsic size in its ref, e.g.
// "image-abc123-1600x900-jpg" (pulled out here so next/image gets a real
// width/height, and correct aspect ratio, without a network round-trip).
function imageDimensions(source) {
  const ref = source?.asset?._ref || "";
  const match = ref.match(/-(\d+)x(\d+)-/);
  if (!match) return { width: 1200, height: 675 };
  return { width: Number(match[1]), height: Number(match[2]) };
}

// Shared by the carousel/mosaic components below: resolves a raw array of
// Sanity images (each optionally carrying its own `alt`) to the plain
// {src, width, height, alt} shape they render from.
function resolveImages(images, width) {
  return (images || [])
    .map((image) => {
      const src = imageUrl(image, { width });
      if (!src) return null;
      return { ...imageDimensions(image), src, fullSrc: imageUrl(image, { width: 2400 }), alt: image.alt || "" };
    })
    .filter(Boolean);
}

// Renders `image`/`carousel`/`mosaic` blocks dropped inline into a post's
// Portable Text body (see the `body` field in sanity/schemaTypes/postType.js):
// plain text blocks render fine with PortableText's defaults, but these
// non-text block types need an explicit component or they're silently
// skipped. Built per-request (inside NewsPostPage, not module scope) so the
// carousel/mosaic's own aria-labels can be translated via `t`.
function createBodyComponents(t) {
  return {
    types: {
      image: ({ value }) => {
        const src = imageUrl(value, { width: 1200 });
        if (!src) return null;
        const { width, height } = imageDimensions(value);
        return (
          <figure className={styles.bodyImageWrap} style={imageSizeStyle(value.size)}>
            <ZoomableImage
              className={styles.bodyImage}
              src={src}
              fullSrc={imageUrl(value, { width: 2400 })}
              alt={value.alt || ""}
              width={width}
              height={height}
              sizes="(min-width: 42rem) 42rem, 100vw"
              enlargeLabel={t("common.enlargeImage")}
              closeLabel={t("common.close")}
            />
            {value.caption && <figcaption className={styles.bodyImageCaption}>{value.caption}</figcaption>}
          </figure>
        );
      },
      carousel: ({ value }) => {
        const images = resolveImages(value.images, 1200);
        if (images.length === 0) return null;
        return (
          <PostCarousel
            images={images}
            caption={value.caption}
            sizeStyle={imageSizeStyle(value.size)}
            enlargeLabel={t("common.enlargeImage")}
            closeLabel={t("common.close")}
            prevLabel={t("common.previousImage")}
            nextLabel={t("common.nextImage")}
            goToImageLabel={t("common.goToImage")}
          />
        );
      },
      mosaic: ({ value }) => {
        const images = resolveImages(value.images, 800);
        if (images.length === 0) return null;
        return (
          <PostMosaic
            images={images}
            caption={value.caption}
            sizeStyle={imageSizeStyle(value.size)}
            enlargeLabel={t("common.enlargeImage")}
            mosaicImageLabel={t("common.mosaicImage")}
            prevLabel={t("common.previousImage")}
            nextLabel={t("common.nextImage")}
            closeLabel={t("common.close")}
          />
        );
      },
    },
  };
}

// Normalizes the resolved `relatedLink` (either a "post" or a "game"
// document, see sanity/schemaTypes/postType.js) into the shape GameCard
// expects, so the same card style used on home/all projects can render it
// (GameCard only ever reads slug/header/badges/title/tagline off `game`).
function relatedCardProps(related, locale) {
  if (!related) return null;
  const isGame = related._type === "game";
  const image = isGame ? related.headerImage : related.cover;
  const translated = isGame ? translateGame(related, locale) : translatePostSummary(related, locale);
  const title = translated.title;
  const tagline = isGame ? translated.tagline || "" : translated.excerpt ? firstSentence(translated.excerpt) : "";
  return {
    isGame,
    href: isGame ? `/projects/${related.slug}` : `/news/${related.slug}`,
    game: {
      slug: related.slug,
      title,
      header: image ? imageUrl(image, { width: 800 }) : null,
      headerAlt: image?.alt || "",
      tagline,
      badges: [],
    },
  };
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const [post, locale] = await Promise.all([getNewsPost(slug), getLocale()]);
  if (!post) return {};
  const { title, excerpt } = translatePostSummary({ ...post, slug }, locale);
  // The route's own opengraph-image.js supplies the image.
  return pageMetadata({
    path: `/news/${slug}`,
    locale,
    title,
    description: firstSentence(excerpt) || undefined,
    type: "article",
  });
}

export default async function NewsPostPage({ params }) {
  const { slug } = await params;
  const locale = await getLocale();
  const t = getTranslator(locale);
  const post = await getNewsPost(slug);
  if (!post) notFound();

  // No height param (unlike the old fixed-crop fetch): the hero's own
  // aspect-ratio + object-fit:cover below does the cropping, same as the
  // game page's headerImage (app/(site)/projects/[slug]/page.js).
  const coverSrc = post.cover ? imageUrl(post.cover, { width: 1600 }) : null;
  const related = relatedCardProps(post.relatedLink, locale);
  const bodyComponents = createBodyComponents(t);
  // getNewsPost()'s query doesn't select `slug` (unlike the list query
  // translatePostSummary expects), so translations are looked up by the
  // route's own slug param directly rather than through that helper.
  const postTranslation = locale === "fr" ? getPostTranslation(slug) : null;
  const title = postTranslation?.title || post.title;

  // BlogPosting rather than NewsArticle: this is a devlog/announcement feed,
  // not journalistic reporting, and NewsArticle's rich-result eligibility
  // assumes Google News enrollment this site doesn't have.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: firstSentence(post.excerpt) || undefined,
    image: coverSrc || undefined,
    datePublished: post.publishedAt || undefined,
    dateModified: post.publishedAt || undefined,
    mainEntityOfPage: `${SITE_URL}/news/${slug}`,
    author: { "@id": `${SITE_URL}/#organization` },
    publisher: { "@id": `${SITE_URL}/#organization` },
  };

  return (
    <article className={`${styles.page} ${related ? styles.pageWide : ""}`}>
      <script
        type="application/ld+json"
        // post is CMS content, but every field here is plain text/URLs
        // serialized as JSON (no HTML from the body is interpolated).
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {coverSrc && (
        <div className={styles.coverWrap}>
          <Image
            className={styles.cover}
            src={coverSrc}
            unoptimized={isGifUrl(coverSrc)}
            alt={post.cover.alt || ""}
            fill
            priority
            sizes="100vw"
          />
        </div>
      )}

      <div className={`${styles.body} ${related ? styles.bodyWide : ""}`}>
        <Link href="/news" className={styles.back}>
          {t("newsPostPage.back")}
        </Link>

        {/* Single column below 60rem; a row with the related card pinned
            to the right (sticky) past that, same responsive pattern as
            the game page's .layout/.sidebar. */}
        <div className={styles.layout}>
          <div className={styles.main}>
            {post.publishedAt && (
              <p className={styles.date}>
                {new Date(post.publishedAt).toLocaleDateString(locale === "fr" ? "fr-FR" : "en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </p>
            )}
            <h1 className={styles.postTitle}>{title}</h1>
            {post.body && (
              <div className={styles.postBody}>
                {postTranslation?.body ? (
                  <TranslatedRichText
                    entries={postTranslation.body}
                    mediaBlocks={post.body.filter((block) => block._type !== "block")}
                    renderMedia={(block) => bodyComponents.types[block._type]?.({ value: block })}
                  />
                ) : (
                  <PortableText value={post.body} components={bodyComponents} />
                )}
              </div>
            )}
          </div>

          {related && (
            <aside className={styles.related}>
              <p className={styles.relatedLabel}>
                {related.isGame ? t("newsPostPage.relatedProject") : t("newsPostPage.relatedPost")}
              </p>
              <GameCard
                game={related.game}
                href={related.href}
                ctaLabel={related.isGame ? t("common.discover") : t("common.read")}
              />
            </aside>
          )}
        </div>
      </div>
    </article>
  );
}
