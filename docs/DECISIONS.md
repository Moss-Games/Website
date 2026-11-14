# Decision log

Each entry: date, decision, why. Goal: a new agent (or human) can understand
the reasoning without having to ask the user again.

## 2026-09-03 — Stack choice: Next.js (JS, not TypeScript)

Decided with the user (direct question, 3 options proposed: Next.js / Vite+React /
static). Next.js chosen for:
- better native integration with Vercel (where the mossgames.fr domain is already connected);
- built-in routing/pages/SEO/image optimization, useful for a multi-page studio site;
- remains pure JS (App Router in `.js`), no TypeScript — explicit user request ("surtout js").

Alternative ruled out: static HTML/CSS/JS site — simpler but less tooling for a site
that will grow (page per game, press, etc.).

## 2026-09-03 — Real content deferred

The user will provide the studio content (games, bio, logo, brand guidelines, contacts)
in a separate follow-up message. For this session: only prepare the technical skeleton
(git repo + Next.js + Vercel link), no invented/detailed placeholder content to avoid
having to undo fake content. The homepage is just a simple message "the site is coming
soon", not the default Next.js/Vercel demo template (which would have been deployed as-is
on mossgames.fr otherwise).

## 2026-09-03 — Direct push to `main`

The user confirmed they want agents to push directly to `main` on the `Moss-Games/Website`
repo, without a manual review step before each push. Every push to `main` triggers a Vercel
production deployment on mossgames.fr (existing GitHub integration, confirmed by user — the
repo was empty before this project).

Implication for future agents: no need to ask for confirmation before a
`git push origin main` on this repo, except for unusual actions (force-push, reset, etc. —
those remain subject to general security rules, never force-push without asking).

## 2026-09-03 — Initial deployment incident: obsolete Root Directory on Vercel project

The very first push did trigger a Vercel deployment, but it **failed**:
`The specified Root Directory "dist" does not exist.` The Vercel project that carries
`mossgames.fr` is called **`ldpdoc`** (project id `prj_2qPvUUb9hUfoFSPqxTc6kIZukT3H`,
scope `geremy-cambus-projects`) — a name inherited from an earlier use of the project to
host the VitePress docs of another repo (`Moss-Games/LesDeuxPelos`, "Les Deux Pelos").
The Git repo connected to the project had already been changed to `Moss-Games/Website`
(by the user, before this session), but two project settings still carried the old config:
- `rootDirectory` = `"dist"` (VitePress build path) → broke every Next.js build
- `framework` = unset

Fixed via the Vercel API (`vercel api /v9/projects/<id> -X PATCH`, after
`vercel login` + `vercel link --project <id>` done by the user):
- `rootDirectory` reset to `null`
- `framework` set to `"nextjs"`

Then `vercel redeploy <deploymentId> --target production` to force a new build with the
correct settings → success, aliased on `www.mossgames.fr`, verified via curl.

**Important for the future**: as long as the old VitePress LDP doc content no longer exists
on this Vercel project, there's no conflict. But the project name (`ldpdoc`) and its
history remain misleading — if a future agent sees a build error mentioning `dist`,
VitePress, or content that doesn't match the Website repo, it's likely a leftover from
this history. Check the Project Settings on vercel.com (Build & Development Settings)
when in doubt rather than starting from scratch.

## 2026-09-04 — All content translated to English

The user requested the entire site be in English. Translated:
- `app/page.js` placeholder text.
- `app/layout.js` metadata (title/description) and `lang` attribute `fr` → `en`.
- All `.md` docs (`README.md`, `docs/STATUS.md`, `docs/DESIGN.md`,
  `docs/DECISIONS.md`, `docs/ONBOARDING.md`).

Why: the site is public-facing on mossgames.fr and the user wants it in English.

## 2026-09-04 — Favicon switched to the baby logo

Previously the favicon fell back to the default Next.js/Vercel icon in some browsers.
Change:
- Added `public/favicon.png` (copy of `public/images/logo.png`).
- `app/layout.js` `metadata.icons.icon` now lists `/images/logo.png` and
  `/favicon.png` explicitly.

Why: ensures the MossGames logo shows in the browser tab across all browsers, not the
Vercel/Next.js default.

## 2026-09-04 — MascotFrame responsiveness fix (huge white side margins)

The user reported enormous white margins left and right of the mascot box in the browser.

Root cause: `.box` used `width: 100%` + `max-width: 72rem` + `margin: auto`. `width: 100%`
resolves to the parent's content width, but combined with `max-width` and `box-sizing`
defaults the box ended up being capped/centered with large gaps, and the `auto` margins
suppressed flex-stretch.

Fix:
- `width: 100vw` so the frame always spans the full viewport.
- `box-sizing: border-box` so the border doesn't inflate the total width.
- `overflow-x: hidden` on `<html>` and `<body>` to prevent a horizontal scrollbar.

Why: full-bleed is the desired look on phones/most laptops, while large monitors get a
capped, centered frame that doesn't stretch absurdly wide.

### Follow-up same day: side margins had disappeared entirely

The `width: 100vw; margin: var(--mascot-frame-margin) 0` fix above zeroed out the
left/right margin, so the box's border sat flush against the viewport edges. The paw
limbs (`.pawLeft`/`.pawRight`), which are positioned to poke out past the border, had no
room to render and got clipped by the new `overflow-x: hidden`.

Fix: `width: calc(100vw - (var(--mascot-frame-margin) * 2))` with
`margin: var(--mascot-frame-margin)` on all four sides (same variable already used for
top/bottom), so the frame keeps a small, consistent gutter on every edge — enough for
the paws to stay visible — without reintroducing the old large centered-gutter look.

## 2026-09-04 — Head/hands now real logo crops, overlapping the page

The user asked for the mascot's head and hands to look like they're actually holding the
site: cropped from the real logo artwork (not generic CSS blobs) and overlapping *onto*
the visible page content, not just poking out past the border. The head in particular
needed to dip down over the top and mask part of the page.

Implementation:
- Wrote a one-off Pillow script (not checked in, not a build step) that masks
  `public/images/logo.png` down to its white character silhouette, recolors that
  silhouette to `--mascot-color` (`#111111`) on a transparent background, then crops the
  head region and one hand region (the other hand is a horizontal mirror of the first,
  since the source art is symmetric). Output: `public/images/mascot-head.png`,
  `mascot-hand-left.png`, `mascot-hand-right.png`.
- `.snout`/`.pawLeft`/`.pawRight` renamed to `.head`/`.handLeft`/`.handRight` in
  `MascotFrame.js` and `MascotFrame.module.css`; they now use these crops as
  `background-image` instead of a flat `background-color` + `border-radius` blob.
- Their `z-index` is now *above* `.content` (was below, like the feet) so most of each
  shape renders on top of the page instead of being hidden by it — this is what makes
  them read as gripping/masking the content rather than just resting behind it.
- `.footLeft`/`.footRight` are untouched (still plain CSS blobs, still below `.content`)
  — out of scope for this request.

Why: matches the "mascot literally holds the page in its arms" concept more literally
than the original placeholder blobs did. See docs/DESIGN.md for the full mechanism and
the CSS custom properties that control size/position/overlap.

Caveat: the crop script isn't committed or wired into any build step. If the source logo
(`public/images/logo.png`) ever changes, the three `mascot-*.png` crops need to be
regenerated by hand with a similar script.

### Follow-up same day: head crop was showing shoulders/body, not just the head

The first `mascot-head.png` crop went too far down (to catch the character's dangling
floppy ear) and pulled in the shoulders/upper torso with it, so the top of the frame read
as a whole upper body poking out, not a head. The user only wanted the head visible there.

Fix: re-cropped tighter — `y: 34–71px` in the source logo, right before the shoulder/arm
silhouette flares out — keeping just the round head and its two ear nubs, dropping the
dangling floppy ear entirely (it's spatially separated from the head by the shoulder line,
so there was no way to keep it without also keeping the shoulder). This changed the crop's
aspect ratio from portrait (~0.77) to a short wide shape (~2.6), so `--mascot-head-width`/
`--mascot-head-height` were resized accordingly.

Known limitation: the source logo is a flat silhouette with no facial detail, so a plain
crop of it reads as a fairly abstract rounded shape with two bumps rather than a clearly
readable "head" once it's small on screen. Flagged to the user as a case where a purpose-
made illustration (hand-drawn or AI-generated from the logo) would read better than a
crop of the existing badge art.

The user tried generating replacement head/hand art with Gemini (fed the logo as a style
reference). First attempt (saved to `~/Downloads`, not part of this repo): usable
silhouette style, but the hands were cropped right at the knuckles (no wrist) with a hard
straight-line cut at the wrist, and the shapes touched the edges of the image canvas
(no transparent padding) — not directly usable as-is. Prompt needs to explicitly ask for
wrist stubs with a smooth/rounded taper (not a straight guillotine cut) and padding around
every shape. See docs/DESIGN.md for the current prompt draft addressing this — it hasn't
been re-run yet, so `public/images/mascot-*.png` are still the plain crops described above,
not Gemini output.

The user also dropped a cleaner digital retracing of the original hand-drawn concept
sketch in `~/Pictures/Untitled.png` (outside the repo) confirming the target composition:
head top-center, hands roughly a quarter of the way down each side, feet bottom-center —
consistent with the current `--mascot-*-offset` values, no repositioning needed from it.

## 2026-09-04 — Inverted palette: black site background, white/off-white mascot

The user asked for the site's background to be black and the mascot character white.
Clarified in a follow-up: the *outer* page background (`<body>`, the margin around the
frame) is black, but the *held page itself* (`.content`, inside the frame — what a visitor
actually reads) stays white. Only the mascot (border, head, hands, feet) is the
off-white/light color.

Changes:
- `app/globals.css`: `--background` → `#0d0d0d` (near-black), `--foreground` → `#fafaf7`
  (off-white). These are read by both `body` and `MascotFrame.module.css` (CSS custom
  properties aren't scoped by CSS Modules), so the whole site now shares one palette
  instead of duplicating hex values. Removed the old "no dark-mode variant" comment since
  the site now commits to a single fixed dark theme by design, not as a gap to fill later.
- `MascotFrame.module.css`: `--mascot-color` now reads `var(--foreground)` (border/feet/
  head/hands). `--mascot-content-bg` is its own explicit `#ffffff` — deliberately *not*
  tied to `--background`, since the held page is supposed to be the opposite tone from the
  site background, not match it.
- `public/images/mascot-head.png` / `mascot-hand-left.png` / `mascot-hand-right.png`
  regenerated (same crop regions as above) with the silhouette recolored to `#fafaf7`
  instead of black.

Side effect caught during review: with the head/hands now off-white and `.content` now
white, the parts of the head/hands that overlap the page (see the "real logo crops"
decision above) were nearly invisible — off-white on white is barely distinguishable, and
the whole point of that overlap is for it to read as the mascot masking part of the page.
First fix was a single soft `drop-shadow` — worked, but read as a blurry shadow rather than
a deliberate design element.

Follow-up: the user confirmed the intended look is "white with a small black outline," so
the soft shadow was replaced with `--mascot-outline` on `.box` — eight stacked
zero-blur `drop-shadow()`s (1px in each of the 8 compass directions) applied via
`filter: var(--mascot-outline)` on `.head`/`.handLeft`/`.handRight`. This fakes a crisp
~1px solid black stroke around the transparent PNG's silhouette (a single `drop-shadow`
can't produce a stroke — it only offsets+blurs the whole alpha shape once, so stacking
several 1px offsets in different directions is the standard CSS trick to approximate an
outline). This is still a CSS-side patch, not a real outline baked into the art — see the
updated Gemini prompt below, which now explicitly asks for "a crisp solid black outline
stroke (2–3px)" instead of a soft dark edge, so future art can drop this filter entirely.

`app/page.js` text was already dark (`text-zinc-900` / `text-zinc-600` via Tailwind, not
inherited from `body`'s color), so it needed no change to stay readable on the now-white
`.content` background.

## 2026-09-04 — Head/hand artwork replaced with Gemini illustrations

Followed the prompt drafted in the previous entries. Full process (prompt text, the
JPEG/checkerboard extraction gotcha, why the middle/bottom sprites map to right/left hand)
is documented in docs/DESIGN.md's "Generating the head/hand artwork with AI" section —
this entry only covers the review fixes applied after first integrating that output.

Two bugs found once the new art was in place, both fixed same day:

1. **Hands were backwards.** The Gemini sprite sheet had one hand with fingers-right/
   wrist-left and another with fingers-left/wrist-right. Naively assigning "middle sprite →
   left hand, bottom sprite → right hand" (the visual reading order) put the *wrist* on the
   side that overlaps `.content` and the *fingers* out in the black margin — backwards from
   how a hand gripping the page should look (fingers reaching onto the page, wrist coming
   from behind/outside). Worked out the correct mapping from the `.handLeft`/`.handRight`
   CSS transforms (which part of each element's box ends up inside vs. outside the border)
   and swapped which file is `mascot-hand-left.png` vs `mascot-hand-right.png` accordingly
   — no CSS changes needed, just the two files' contents.
2. **The neck hung too far down.** The generated head included a long tapering
   neck/body-connector stroke (visually similar to the logo's floppy ear) that dangled deep
   into `.content` — the user wanted only the head visible, with the neck effectively
   "hidden by the frame." Fixed by cropping `mascot-head.png` itself (Pillow, using the same
   row-width-scan technique as the earlier plain-crop iteration) at the point where the
   round head's natural curve stops and the isolated neck stroke begins — leaving a
   near-complete round head silhouette with only a small stub of the neck line remaining,
   short enough to read as "tucked behind the border" rather than a dangling body part.

Also **scaled the head/hands up 1.3x** per the user's request (feet untouched) —
`--mascot-head-width`/`-height` and `--mascot-hand-width`/`-height` (desktop and the
`@media (max-width: 640px)` block) increased proportionally, recomputed for the new crop's
aspect ratio (~1.11, close to square, now that the long neck is gone — previously ~0.86).

### Follow-up same day: the neck-crop above cut into the muzzle, not just the neck

The row-width scan showed a sharp jump in the shape's left edge between two sample rows and
that was read as "the round head closes here, only the neck continues below" — but the cut
line picked from that (before re-verifying against the actual pixels) landed 2-4px *before*
the muzzle's curve actually finished closing, not after. Visually this left the muzzle with
a flat, open edge instead of its natural closed curve — the user immediately spotted it
("tu as coupé le museau"), since the round head is the shape that has to read cleanly; the
neck is the part that's supposed to disappear.

Fixed by re-extracting the head from the original Gemini sprite sheet (rather than
re-cropping the already-cropped file, which was compounding coordinate/padding offsets and
making it harder to reason about exactly where each cut landed) and re-scanning row widths
at 2px resolution right around the suspected closure point to find the true jump — from
width 321 at one row to 156 two rows later, meaning the muzzle's own curve fully closes in
that 2px gap. Cut a few pixels *after* that point (not before), which keeps the muzzle's
closing curve completely intact and leaves only a very short, clean neck stub. Lesson: when
cutting a traced/generated silhouette at a shape boundary, confirm the exact row where the
width jump happens (and cut just past it) rather than approximating from a coarser scan.

## 2026-09-04 — Correction: the long dangling shape is the nose, not a neck to shorten

Everything above about "cropping the neck" was based on a misreading. The character in
`public/images/logo.png` is an **anteater** (tamanoir) — the long tapering shape drooping
from the head is its **nose**, a defining feature, not a neck/floppy-ear stub to trim away.
The user had been iterating separately with Gemini (chat exported to a PDF, reviewed for
context) trying to get better head/hand art; Gemini kept misunderstanding the same way this
project's earlier sessions did, alternately drawing the head with no nose at all or an
overly short one, and the user eventually gave up on that thread ("Gemini est perdu") and
asked to fix it here directly using the assets already on hand instead.

Fix: re-extracted `mascot-head.png` from the original Gemini sprite sheet
(`~/Downloads/Gemini_Generated_Image_2vd5cx2vd5cx2vd5.jpeg`) keeping the **full-length
nose intact** — no cropping at the nose/head junction at all. This is very close to the
very first (pre-"neck fix") integration from earlier today; the intervening crop attempts
were solving the wrong problem.

### What "hide the neck" actually means: a reference crop, not a length trim

The user then provided the real target as an image (`~/Pictures/refcrop.png`): the
full-nose head above, with a red scribble marking a region on the **round head's own
bottom-left** — not the nose at all — as "this part should be cut away, it's hidden behind
the frame." In other words: the head's own base (where a neck/body would attach, on the
side away from the nose) is what needs to disappear; the nose stays completely intact
because it's the part meant to dip onto the page.

Applied that exact crop, mapped from the reference image onto the actual asset:

- Detected the red scribble by color (`r>150, g<100, b<100`), then closed the scribbled
  zigzag into a solid region: dilate (`MaxFilter`) until the strokes merge into one blob,
  then flood-fill from the canvas border to fill in any small enclosed gaps that dilation
  alone didn't close (rather than eroding back down, which reintroduced gaps — filling is
  more robust for a rough hand-drawn scribble than a dilate/erode "closing").
- Aligned `refcrop.png`'s coordinate space to the actual asset's by comparing the bounding
  box of near-black outline pixels in both images — they matched almost exactly in size
  (~590×694 vs ~588×694), just offset by a constant `(46, 112)` translation (the reference
  image had extra padding added around it before being annotated). No scaling needed.
- Cut (set alpha to 0) every pixel in `mascot-head.png` whose translated coordinate fell
  inside the filled red region, then re-trimmed to the new content bounding box.

Result: the round head now has a clean, deliberate **open edge** (no closing outline
stroke) on its lower-left, while the rest of the circle and the entire nose are untouched.
`--mascot-head-overlap` was changed from `-15%` to `-35%` so that open edge lands right at
the box's border line — from a normal viewing distance it reads as the head emerging from
behind the frame, not as a broken/incomplete shape. If `--mascot-head-width`/`-height` or
the border/margin sizing changes later, re-check that this open edge still lines up with
the border rather than floating visibly in the margin or content.

### Hands: reverted to the Gemini art, a custom scalloped-paw redraw was a step backward

Independently, mid-fix, an attempt was made to replace the Gemini hand art with a hand-
drawn (PIL primitives: capsule + overlapping circles) scalloped paw, reasoning that the
user's separate Gemini chat had called the hands "too human." The user clarified: keep the
Gemini hands as they were (`mascot-hand-left.png`/`mascot-hand-right.png` from
`~/Downloads/Gemini_Generated_Image_2vd5cx2vd5cx2vd5.jpeg`, the wrist+fingers art already
integrated earlier) — the "too human" feedback was about a *different, later* Gemini
attempt the user was exploring separately, not a rejection of what's already on the site.
Re-extracted the original two hand crops (same left/right mapping as before — see the
"hands were backwards" decision above) to undo the scalloped-paw detour.

## 2026-09-04 — Head cut edge needs its own outline; feet are now real art too

Two more fixes the same day, after the reference-crop fix above:

**The cut edge had no outline, and read as invisible against the white page.** The reasoning
at the time was "this edge should be hidden behind the frame, so it doesn't need a stroke" —
but wherever that edge actually sits over the white `.content` (not pure black margin), a
white-fill shape with no black stroke against a white page is just invisible, which is what
the user hit ("carré blanc sur blanc, on voit rien"). Fixed by drawing a new black outline
band (~6px, matching the existing stroke width elsewhere) along the cut boundary itself —
computed as: dilate the (translated) cut-region mask by the stroke width, intersect that
with what remains of the head after cutting, and paint that intersection black. This adds a
stroke exactly where the cut exposed a raw edge, without touching the outline anywhere else
on the shape. The line follows the original hand-scribbled reference exactly, so it's a bit
wobbly rather than perfectly smooth — acceptable for now, matches the hand-drawn feel of
the other assets.

**Feet are now real logo crops**, not CSS blobs — same masking technique as the head/hands
(extract the white leg silhouette from `public/images/logo.png`, upscale with a blur pass
before thresholding to smooth the small source's jagged edges, add the same outline
treatment). `public/images/mascot-foot-left.png` / `mascot-foot-right.png`, referenced by
`.footLeft`/`.footRight` in place of the old `border-radius` blob + `background-color`.
They stay a background layer (z-index below `.content`, unchanged mechanic — only the
outward half is visible) per the user's request; only the artwork changed. Also lowered how
far they poke out (`--mascot-foot-drop` from the old hardcoded `-60%` to `-40%`) so more of
each foot is visible below the border, per "descends un peu les pieds... dépasser sous le
cadre."

### Follow-up: outline thickness was wildly inconsistent between assets

Comparing screenshots, the head's outline looked much thicker than the hands', and the
feet's was barely visible at all. Root cause: each asset's outline was some fixed pixel
width *in its own source image*, but the assets are displayed at very different CSS sizes
(head ~125px wide, hands ~96px, feet ~55-58px) — the same source-pixel outline becomes a
very different on-screen thickness depending on how much the browser scales that image
down. The feet in particular were extracted from a tiny region of the 288px logo and
upscaled, so their outline (a few px in a ~450px source) shrank to under half a pixel once
displayed at ~56px — effectively invisible.

Fixed by re-deriving every outline from a **target on-screen thickness** instead of a fixed
source-pixel width: took the hands' current look as the reference (~1.6px on screen at
their ~96px display width), then for the head and both feet, computed
`native_outline_px = target_screen_px * native_image_width / css_display_width` and
re-stroked each shape at that thickness — erode the shape's alpha mask by that many pixels,
the eroded-away band becomes the new outline (black), the rest stays fill color. This
replaces whatever outline thickness the source art happened to have with one sized
correctly for how large the element actually renders, and doubles as a clean way to
guarantee the head's cut-edge outline (added in the fix above) matches the rest of its own
outline exactly, since the whole shape gets re-stroked in one pass.

If `--mascot-head-width` or the foot width custom properties change significantly later,
these on-screen outline thicknesses will drift again and may be worth recomputing the same
way (there's no build step that keeps them in sync automatically).

## 2026-09-04 — Head cut redone as a clean straight line; alignment fixed

Two more rounds of feedback on the head cut:

**The cut line looked wobbly/jagged**, and its left edge didn't read as "organic" where it
met the nose. Both traced back to the same cause: the cut boundary was the raw, hand-
scribbled red-mask shape from `refcrop.png`, followed pixel-for-pixel — inherently uneven,
since it's a mouse scribble. Replaced with a **geometrically clean cut**: the nose's left
edge is actually drawn as a visible line *inside* the head's fill (not just the outer
silhouette boundary) — traced it by scanning each row for a black run with fill on both
sides (an "internal" stroke, as opposed to the outer boundary which has transparency on one
side). That internal line starts at a sharp corner around `(335, 300)` in the source
sprite — the point where the muzzle's round curve gives way to the nose's straight taper.
The new cut is: a **perfectly straight horizontal line** from the muzzle's outer left edge
over to that corner, then follow the nose's own (already smooth, hand-drawn) left edge for
everything below — so the "organic" part is literally the original artist's line, not a
scribble trace. The old red-mask cut is still unioned in underneath (below/left of the new
line) to clean up a stray bit of the muzzle's own chin/jaw curve that would otherwise be
left floating disconnected once the area around it was cut away. Re-ran the same uniform
outline pass (see the entry above) afterward so the new straight edge matches the rest of
the shape's stroke weight.

**The cut didn't line up with the border.** Measured where the new cut sits as a fraction
of the image's height (`296/716 ≈ 41%`) and set `--mascot-head-overlap` to `-41%`
accordingly (was `-35%`, tuned for the old cut's different position). At that overlap the
head needs ~60px of headroom above the border to not get clipped by the viewport — more
than the existing `2.5rem` (40px) `--mascot-frame-margin` allowed, which is why the first
attempt at this rendered with the head's ears cut off at the top of the page. Increased
`--mascot-frame-margin` to `4.5rem` (desktop) / `3rem` (mobile, was `1.25rem`) to give it
room. This also incidentally gives the hands/feet a bit more breathing room on the sides
and bottom, which lines up with the earlier "let the feet drop further" request rather than
working against it.

Also moved both hands to `--mascot-hand-left-offset-y` / `-right-offset-y: 35%` (were
`38%`/`46%`) per a direct request to bring them higher and closer to each other vertically.

### Follow-up: the new cut still showed two nearly-parallel lines

The straight cut (previous entry) fixed the wobble, but introduced a different artifact: a
short stray line visible just below the main cut, near where it meets the round head's own
left edge. Cause: the fix kept the *original* muzzle boundary untouched for
`y <= Y_CUT`, then added the new straight line starting exactly at `Y_CUT` — but the
original boundary's natural curve doesn't reach the same point the straight line starts
from, so both ended up drawn, close together but not coincident.

Fixed by replacing the *entire* transition (not just adding a line on top of it): for the
band from the shape's own leftmost point down to the corner where the nose begins, classify
every pixel by which side of the straight line A→B it falls on (a proper two-point
half-plane test, not a Y-based threshold) and remove anything on the wrong side — the
original curve in that band is gone, not just occluded, so there's only one boundary left,
not two. A plain infinite-line test doesn't work for the *whole* image (points far from the
segment, like the nose tip, end up on the "wrong" side of the extended line), so this test
is only applied within the transition band; beyond the corner, the earlier internal-nose-
line threshold takes back over. The line segment is also drawn slightly past both of its
endpoints (extended ~10-15%) so it visibly overlaps whatever it's connecting to, rather than
leaving a hairline gap. Re-ran the uniform outline pass afterward, which further smoothed
what small seams remained.

### Follow-up: header/hand alignment retuned, plus a note on the feet

Nudged `--mascot-head-overlap` slightly further (to `-43%`) for a small additional lift
requested directly. Re-verified this still fits inside `--mascot-frame-margin` on both the
desktop and `@media (max-width: 640px)` values (it does, with margin to spare) — worth
re-checking any time the head's height or overlap changes again, since these two values are
coupled and nothing enforces that automatically.

On the feet being "still not in the background": re-verified concretely (via a headless
browser's computed styles, not just visual inspection) that `.footLeft`/`.footRight` render
at `z-index: 1`, `.content` at `z-index: 2`, and that each foot's bounding box straddles
`.content`'s bottom edge with the portion inside `.content`'s bounds correctly occluded —
this matches the intended "background layer, only the outward half visible" mechanic
exactly as implemented for the original placeholder blobs. No code path was found that
would put the feet above `.content`. If this still doesn't match what's visible on screen,
the cause is more likely something other than z-index (e.g. the feet's now-thicker, more
detailed outline reading as visually "foreground-weight" even while technically layered
behind the page) — flagged back to the user rather than guessed at further.

### The actual bug: a foot crossing the border visually broke the border line

Turned out there *was* a real bug, just not in `.content`'s z-index. `.box`'s border is
painted as part of the box's own background/border layer, and **a parent's own border
always paints before (behind) its positioned children** — there is no z-index value on a
child that puts it behind its own parent's border. So `.footLeft`/`.footRight`
(`z-index: 1`) always painted on top of `.box`'s border wherever a foot's shape crossed it,
covering that section of the border ring with the foot's fill — the foot looked like it
broke *through* the frame rather than emerging from behind it. Confirmed by zooming into a
screenshot at that exact crossing point: the border line visibly stopped where each foot
crossed it.

Fixed with a second element, `.frame` — a duplicate of `.box`'s border (same width, color,
radius), absolutely positioned at `inset: 0`, `pointer-events: none`, at a z-index *between*
the feet and the head/hands (`.content: 2`, `.frame: 3`, head/hands bumped from `3` to `4`
to stay above it). It's pixel-identical to the real border everywhere except where it now
also paints over the feet, patching the crossing without affecting how the head/hands cross
the border (they're still meant to overlap on top, unaffected since they're above `.frame`
too).

### Head reverted to the pre-straight-cut version

Per direct request, rolled `mascot-head.png` back to the state right after the outline-
consistency fix — full nose, the *original* reference-image cut (not the later straight-
line rework), re-run through the same uniform-outline pass. The straight-cut geometry
experiments above are left in history for context but are no longer what's deployed.

## 2026-09-04 — "MOSS" / "GAMES" wordmark added, flanking the head

The user asked for the studio name split around the mascot's head — "MOSS" in the top
margin to the left, "GAMES" to the right, both white, set in a specific font: **Super Corn**
by Ali Hamidi ([fontspace.com/super-corn-font-f102376](https://www.fontspace.com/super-corn-font-f102376)),
freeware, free for personal and commercial use. It isn't on Google Fonts, so it's
self-hosted: downloaded, saved as `app/fonts/SuperCorn.ttf`, and wired up with
`next/font/local` in `app/layout.js` (exposed as the `--font-super-corn` CSS variable,
same pattern as the existing Geist fonts).

`.brandLeft`/`.brandRight` in `MascotFrame.module.css` are plain text spans, positioned
in the top margin band (vertically centered via `top: calc(var(--mascot-frame-margin) / -2)`
+ `transform: translate(-50%, -50%)`, so they automatically stay centered in that strip
if the margin height changes), horizontally on either side of the head with enough
clearance (`--mascot-brand-left-x`/`-right-x`: `22%`/`82%` desktop, `15%`/`88%` mobile).
Not part of `.limb` (they're not a body part poking through the border), and
`pointer-events: none` + `user-select: none` since they're decorative, layered with the
rest of the frame furniture.

## 2026-09-04 — Game carousel: file-based per-game folders, not a JSON/CMS

The user wants a homepage carousel of MossGames' games (only Digitum for now, more
later — e.g. "The Way It Was", still text-only, no folder yet) where **adding a
game means adding a folder** to `public/games/<Name>/`, auto-detected, no code
change. Explicit requirement: define the game's content as individual files
(png/txt/md with precise names), not a single JSON blob — easier for a
non-technical person to edit one fact at a time. Full contract in `docs/GAMES.md`;
implementation is `lib/games.js` (`fs.readdirSync` over `public/games/`) +
`app/components/GameCarousel.js` (homepage) + `app/games/[slug]/page.js` (per-game
page).

Decided **not** to hotlink Steam's CDN image/video URLs directly — they carry a
`?t=...` token that can rotate/expire — so all Digitum media (header, cover, 6
screenshots, 1 trailer) was downloaded and committed into
`public/games/Digitum/`. The trailer in particular: Steam only serves HLS/DASH
manifests, no direct `.mp4`, so it was pulled and re-encoded with `ffmpeg`
(`-c copy` from the HLS manifest → 18.8MB raw 1080p60, then re-encoded to 1280px
width / CRF 23 → 7.4MB, plus a `trailer-poster.jpg` extracted as a still frame).
Source data for Digitum: the Steam store page embeds a JSON blob (`data-props` on
the `gamehighlight_desktopcarousel` div) with the full screenshot list and trailer
manifest URLs — more complete/reliable than what renders in the visible HTML, and
is how all 6 screenshots (not just the 1 that shows in a plain fetch) were found.

Field naming: the storefront link is `store-url.txt` → `storeUrl`, not
`steam-url.txt` — chosen generically from the start of the second game (itch.io)
because not every MossGames title will be on Steam. The "View on Steam" button
label is derived from the URL's domain (`storeLabel()` in `lib/games.js`) rather
than hardcoded, so an itch.io link renders "View on itch.io" automatically; add a
case there if a new storefront shows up.

**itch.io can't be scraped like Steam.** Tried adding a second game
(`tiom311.itch.io/gwaver`) as a test of the multi-game carousel: itch.io serves a
Cloudflare JS challenge that blocks plain `curl` and headless Chrome alike (tried
`--headless=new` with a spoofed user-agent and a 15s virtual-time budget — still
only gets the "Just a moment..." interstitial). `WebSearch` surfaced a one-line
description but no images. The user declined installing the `claude-in-chrome`
extension (real-browser automation) when offered as the fallback. Result: a
`public/games/Gwaver/` folder exists as `order.txt` = 2, with only a title and
that one-line tagline — no cover image, no description — kept as-is per the
user's explicit choice, purely to prove the carousel handles more than one entry.
Needs real assets before it's presentable; either the user supplies them directly,
or a future agent tries again with real browser access.

Also that same session: removed the "MossGames" / "the site is coming soon"
placeholder text from the homepage once the carousel gave it real content
("le site n'est plus coming soon"), and added an "About Us" link — top-right
corner of the screen, white text — to `MascotFrame.js` (renders on every page,
same margin band as the MOSS/GAMES wordmark) linking to a new `/about` page.
That page is a placeholder ("Studio information coming soon.") since real About
Us content is still pending from the user.

## 2026-09-04 — Discord card, and confirming the "content scrolls, mascot stays put" behavior

Added a Discord section below the carousel, per the user's request, linking to
the studio's invite (`https://discord.gg/sEzbqYjmZ4`). No architecture change was
needed for "the page should scroll but the mascot frame stays where it is" — that
was already how `MascotFrame.module.css` worked (`.content` is `position: absolute;
inset: 0; overflow: auto` inside a `.box` whose height is fixed to the viewport;
`.head`/`.handLeft`/`.handRight`/`.footLeft`/`.footRight`/`.frame` are siblings of
`.content`, not inside it, so they never move when `.content`'s own content
overflows and scrolls). Adding the Discord section was simply adding enough
content to make that existing scroll behavior visible; verified with a headless
screenshot showing `.content`'s own scrollbar.

Discord's official `discord.com/widget` iframe only ever shows who's currently
online (with an online-member list/avatar strip), and that's a fixed, non-
configurable feature of the widget — it cannot be made to show the total member
count instead. The user wanted total count, not online count, so rather than
embedding that iframe, `lib/discord.js` fetches the invite's public info
server-side (`GET https://discord.com/api/v10/invites/{code}?with_counts=true`,
no auth required — returns `approximate_member_count` and resolves the numeric
guild ID needed for the icon URL) and `app/components/DiscordCard.js` renders a
small custom card (icon, server name, "N members") linking out to the invite.
Fetched with `next: { revalidate: 3600 }` so it's not re-fetched on every request.

## 2026-09-04 — MOSS/GAMES brought closer together; fixed a pre-existing mobile overlap

Direct request: bring "MOSS" and "GAMES" closer to the head on desktop
(`--mascot-brand-left-x`/`-right-x`: `39%`/`68%` → `45%`/`63%`), with an explicit
warning to be careful on mobile since they were already cramped there.

Checking the mobile breakpoint turned up a real, pre-existing bug (not caused by
this change): `--mascot-head-offset-x` (`54%`) isn't overridden in the
`@media (max-width: 640px)` block, but the mobile head is much smaller in
absolute size while the *box* is also much narrower — so as a fraction of box
width the head is actually wider on mobile (~±15% of box width) than the
desktop math assumed. The old mobile `--mascot-brand-right-x` (`58%`) landed
right inside that span, so "GAMES" was rendering partly behind/under the head.
Fixed by moving the mobile values further out — `--mascot-brand-left-x: 25%`,
`--mascot-brand-right-x: 72%` — clear of the head on both sides.

That in turn collided with `.aboutUs` (top-right corner, `right: 1.5rem` desktop):
on mobile "GAMES" and "ABOUT US" were landing on top of each other. Shrunk
`.aboutUs`'s mobile-only override further (`right: 0.5rem`, `font-size: 0.5rem`,
was `0.75rem`/`0.6rem`) so all three (MOSS, GAMES, About Us) fit on one line
without touching. This is a tight fit by nature — three text elements sharing one
narrow margin band — so re-check this trio any time `--mascot-head-width` or
either brand offset changes on mobile again.

## 2026-09-04 — Carousel: one project at a time, much bigger

Direct request: show only one game at a time (not several side by side) and make
the carousel considerably larger. `app/components/GameCarousel.module.css`:
`.carousel` max-width grew to `min(76rem, 94vw)`; `.card` changed from a fixed
`min(42rem, 88vw)` card among several visible at once to `flex: 0 0 100%; width:
100%` — each card now exactly fills the carousel, so scrolling to the next one
(via the arrow buttons) fully replaces what's on screen instead of sliding
partially into view. Also dropped `.track`'s `padding: 0.5rem` (it was leaving an
~8px sliver of the next card visible at the edge, working against "only one at a
time") and the `justify-content: safe center` trick from the previous
multiple-cards-visible layout (no longer needed — a single full-width card has
nothing to center against). `GameCarousel.js`'s `scrollByCard` simplified to
scroll by `el.clientWidth` directly instead of measuring a card's own width plus
an assumed gap, since card width now always equals the track's visible width.

## 2026-09-04 — Literal moss on the frame's corners and edges (first pass: PNG crops)

The user supplied a reference sheet (a grid of green, black-outlined moss/lichen
clusters, cartoon-illustration style — visually close to the mascot's own
black-outline-on-flat-fill look) and asked for that kind of moss on the frame's
edges and corners, "coherent" with the existing design — an on-the-nose pun on
the studio name that fits the existing "mascot literally holds the site" bit.

First implementation extracted 8 crops from that reference sheet as static PNGs
(same white-background-masking technique as the mascot's own head/hand/foot
art, using `scipy.ndimage.label` to split the sheet's 15 already-separate
clusters) and positioned them with `background-image` on 8 `MascotFrame.module.css`
classes. **Superseded same day** — see the next entry — by a fully procedural
version; kept this entry for the "how the reference was sourced/analyzed" trail,
but the PNG files themselves were deleted.

## 2026-09-04 — Moss redone as procedural flat blobs, not PNGs

Follow-up request: generate the moss procedurally instead of using the PNG
crops above, and make it flatter and snugger against the edges/corners. A
second reference image (icon mockups of moss growing into picture-frame
corners) clarified the target look: a bumpy, cauliflower/lichen-like silhouette
with many small fused lobes, tucked right into the corner — not the smooth
single blob the first PNG-crop pass produced.

New approach, no image assets at all:
- `lib/moss.js`: a seeded PRNG (`mulberry32` keyed off a string hash of the
  piece's name, e.g. `"corner-tl"`) scatters N small circles around the center
  of a 0–100 local coordinate box, distance-biased toward the center
  (`rand^1.4`) for a denser core with looser edges. Deterministic — same seed
  always produces the same shape — specifically so this can run in
  `MascotFrame.js` as a plain Server Component with no hydration risk (no
  `Math.random()`, no client component needed).
- `app/components/MossPatch.js`: renders that circle set as inline SVG, fused
  into one lumpy silhouette via the classic "goo" filter
  (`feGaussianBlur` + `feColorMatrix` sharp-thresholding the blurred alpha).
  Drawn twice — a black layer of slightly larger circles first (becomes the
  outline), a green layer of the same circles on top (two alternating flat
  greens, `#5a8c3d`/`#4c7a33`, sampled from the reference sheet's median green —
  no gradients, stays flat per the request).
- Getting the bumpy look right took two tuning passes: the first attempt (6-8
  large circles, blur `stdDeviation=3.2`) read as one smooth rounded blob, not
  lobed. Fixed by using many more, smaller circles (14-16 for corners, 6 for
  the smaller edge tufts) with less blur (`1.8`) and a steeper alpha threshold
  — keeps individual lobes visible while still fusing overlapping ones at the
  seams.

Two real bugs hit while wiring this up as a `<svg>` sized via CSS custom
properties (same tunable-via-CSS convention as the rest of the frame):
1. An inline `style={{ width: "100%", height: "100%" }}` on the `<svg>`
   overrode the sizing classes entirely — inline `style` always wins over a
   CSS Module class regardless of specificity — and since the `<svg>` is
   `position: absolute`, `100%` resolved against `.box` itself, blowing every
   moss patch up to cover almost the whole frame. Fixed by dropping the inline
   width/height and letting the `.mossCornerTl` etc. classes' own
   width/height custom properties size the element.
2. The edge tufts (non-square containers, e.g. `4.4rem × 2.4rem`) rendered
   tiny and squeezed into one corner of their box. Cause: a plain `<svg
   viewBox="0 0 100 100">` with no `preserveAspectRatio` override defaults to
   `xMidYMid meet`, which uniformly scales the square viewBox to fit the
   *smaller* dimension of a non-square container and letterboxes the rest —
   so the circle cluster (generated for a square coordinate space) rendered
   far smaller than intended. Fixed with `preserveAspectRatio="none"`, which
   also conveniently means the container's own aspect ratio now does the
   elongation for edge tufts (a circle becomes a flat ellipse for free) — no
   need for a separate `stretchX`/`stretchY` cluster parameter, which was
   removed after making things worse when combined with the aspect-ratio fix
   (double elongation).

Positioning mechanism is unchanged from the PNG version: each piece centers on
its corner/edge point via `translate(-50%, -50%)` (`.moss` + 8 per-piece
classes in `MascotFrame.module.css`), same trick as the head/hands, so it
grows onto the border, margin, and content at once. Sizes collapsed from 7
per-piece width/height custom properties down to `--mascot-moss-corner-size`
(all 4 corners share one size — the generator supplies shape variety, not
pre-baked art, so they don't need individually-tuned aspect ratios anymore)
plus `--mascot-moss-edge-top-tuft-width`/`-height` and
`--mascot-moss-edge-side-tuft-width`/`-height`. Corner/edge-tuft *positions*
(top tufts at 15%/85%, side tufts at 62%/68% down the edges) are unchanged
from the PNG version — still chosen to clear the head/hands/feet, still no
tuft on the bottom edge for the same reason (too close to the feet).

## 2026-09-04 — Moss: stop overlapping the box, monochrome green, a lot more of it

Follow-up round on the procedural moss above, from a screenshot showing the
corner/edge clumps still spilling onto the white `.content` (the previous
`translate(-50%, -50%)` centering — copied from the head/hand mechanic, which
is *supposed* to overlap the content — was wrong for moss, which the user
wants flush against the frame instead) plus a second reference image (icon
mockups of moss tucked into a room/frame corner, one solid green, clearly
bumpy-lobed) and three explicit asks: stop the overlap, monochrome green (drop
the two-tone fill from the previous pass), and more of it — including some
loose in the black margin bands near the actual screen edge, not just
attached to the box.

**No more overlap.** `lib/moss.js`'s `generateMossCluster` gained
`anchorX`/`anchorY` (where in the local 0-100 box the cluster's mass
concentrates — previously hardcoded to the center, `50,50`) and
`angleStart`/`angleSpan` (restrict which directions circles scatter in,
radians). Each corner/edge container is now shifted with `transform` so the
*entire* container sits on the margin side of its anchor point (e.g. the
top-left corner container is `translate(-100%, -100%)`, not `-50%, -50%`, so
it occupies the region up-and-left of the box's corner, touching it only at
one point) — and the generator's `anchorX`/`anchorY` is set to whichever
corner of the *container's own* local box now coincides with that touch point
(e.g. `(100, 100)` for the top-left piece, since translating the container by
its own full size moves local point `(100,100)` onto the true corner). Circles
are then restricted to the quarter-circle (`angleSpan = π/2`) or half-circle
(edges, `angleSpan = π`) sweep pointing away from the border, so no circle
can extend back across the touch point onto the content. All of this is
computed per-piece in `MascotFrame.js` (`CORNER_MOSS`/`EDGE_MOSS` config
arrays) rather than by hand per class, since getting the anchor/angle/transform
combination right for each of the 4 corners + 4 edges by hand would be
error-prone — see the arrays there for the actual angle values per piece.

**Monochrome.** `MossPatch.js`'s two alternating greens collapsed to one flat
`MOSS_GREEN` constant — still a black outline, still flat (no gradient), just
one green instead of two.

**A lot more of it.** Edge tufts went from 1 per side to 2 (8 total, config in
`MascotFrame.js`'s `EDGE_MOSS`, positioned in the gaps between the corners and
the head/hands/feet — including the bottom edge now, which the first
procedural pass had skipped as "too close to the feet"; moving the tufts fully
into the margin via the same anchor/angle mechanism above means they no longer
compete with the feet for the same visual space, so two now sit at 15%/85%
along the bottom). Plus 4 new clumps (`OUTER_MOSS`) with `position: fixed`
near the actual viewport corners (`0.75rem` from the true screen edge,
`--mascot-moss-outer-size`, `3rem` desktop / `1.8rem` mobile) — independent of
`.box` entirely, since reaching the true screen edge from a box-relative
element isn't possible with plain `top`/`left` percentages. These scatter in a
full circle (no angle restriction) since they sit in open black space with
nothing to avoid overlapping.

### Follow-up: corners changed to a wavy arc/vine, not a round clump

A second reference image (icon mockups of a wavy black line curving around a
picture-frame corner) showed the actual target shape: a thin, wavy rope/vine
tracing a diagonal arc near the corner, not a round clump sitting on the
point. Added `generateMossArc` to `lib/moss.js` — same circle-fusion technique,
but circles are placed roughly evenly along an arc at a near-fixed radius
(with jitter for waviness) instead of scattered randomly around a center.
`MossPatch.js` gained a `variant` prop (`"blob"` default, `"arc"` for corners)
switching which generator it calls; `CORNER_MOSS` in `MascotFrame.js` switched
to `variant: "arc"`. Took a few rounds of tuning `radius` (how far the arc sits
from the corner — too large left a visible gap to the frame, too small
collapsed the lobes into one blob) before landing on `radius: 18`ish with
small (5-7 unit) circles.

### Follow-up: corner moss reverted, then all moss removed from the site

Next round of feedback: the corner arc looked "unie" (a single united mass)
was actually failing — a small separate blob kept appearing right next to the
main corner shape, breaking the "one piece" look the user wanted, and they
also asked for it thicker. Root cause turned out to be `OUTER_MOSS` (the
`position: fixed` clumps near the true viewport corners, added in an earlier
round) rendering right next to the corner arc and reading as a broken-off
piece rather than a second, intentional decoration. Mid-fix (bumping corner
circle size from 5-7 to 9-12 units, tightening `radiusJitter`, and moving edge
tufts further from the corners for clearer separation), the user decided moss
across the whole site wasn't working and asked to remove it entirely.

**Moss was fully reverted** — `app/components/MascotFrame.js` and
`MascotFrame.module.css` restored to their pre-moss state (just the box,
head/hands/feet, brand wordmark, About Us link, and the `.frame` border
patch), `app/components/MossPatch.js` and `lib/moss.js` deleted. The
`public/games/*` game-carousel work and the Discord card from earlier the same
day are unaffected — this reverts only the corner/edge moss decoration
described in the three entries above. If moss comes back, treat it as a fresh
attempt rather than resuming this one: the round/arc-blob approach was tried
fairly thoroughly across several iterations without landing on something the
user was happy with — a different technique (hand-drawn/illustrated art,
closer to how the head/hand/foot assets were done, rather than procedural
circle-fusion) might be worth trying first.

## 2026-09-06 — Newsletter signups (Neon Postgres + Resend), Vercel project renamed

Newsletter signup form (`app/components/Newsletter.js`) wired to a real backend:
- **Storage**: user was offered Google Sheets/Drive vs. storing on Vercel directly, and
  chose Vercel. Provisioned **Neon Postgres** via the Vercel Marketplace
  (`vercel integration add neon`, resource `neon-erin-fence`, region `fra1`). Table
  `newsletter_signups` (email, created_at), managed in `lib/newsletter.js`, written to by
  `app/api/newsletter/route.js`.
- **Outbound email**: provisioned **Resend** via the Vercel Marketplace (`resend/resend-email`,
  resource `resend-email-coffee-magnet`, region `eu-west-1`, domain `mossgames.fr`) to send
  an automatic welcome email on signup, with an unsubscribe link. Domain DNS verification
  with Resend is a manual step the user still needs to complete before sending to arbitrary
  recipients (sandbox mode only reaches the account's own verified address until then).

Also renamed the Vercel project itself from the historical `ldpdoc` name (see the
2026-09-03 "Initial deployment incident" entry above) to **`mossgames-website`**
(`vercel project rename ldpdoc mossgames-website`), at the user's request. Confirmed safe:
same project ID (`prj_2qPvUUb9hUfoFSPqxTc6kIZukT3H`), the `mossgames.fr` / `www.mossgames.fr`
custom domain is keyed to the project ID (not the name) and stayed attached, and nothing in
the repo hardcoded the old `*.vercel.app` preview URLs. Local `.vercel/project.json` and
`docs/ONBOARDING.md` / `docs/STATUS.md` updated to the new name.

## 2026-09-06 — Welcome email moved entirely into Resend (Template + Automation)

Follow-up to the entry above: the user asked to manage the welcome email "entirely from
Resend" rather than have its HTML hardcoded in this repo. The `resend` npm SDK (installed
version) exposes a much richer API than typical transactional-email usage suggests —
`templates`, `automations`, `contacts`, `events`, `topics`, `segments`, `webhooks` — confirmed
by reading `node_modules/resend/dist/index.d.mts` rather than assuming from training data.

What's in Resend now (created via one-off provisioning scripts, not checked into the repo):
- A published **Template** "Newsletter welcome email" (HTML with the MossGames logo), using
  the *reserved* merge tag `{{{RESEND_UNSUBSCRIBE_URL}}}` for the unsubscribe link.
- An **Automation** "Newsletter welcome email" (id captured only in Resend, not in code):
  trigger step on custom event `newsletter.signup` -> `send_email` step referencing that
  Template.
- A **Webhook** (`resend.webhooks.create`) posting `contact.updated` / `contact.deleted` to
  `https://www.mossgames.fr/api/webhooks/resend`, signing secret stored as
  `RESEND_WEBHOOK_SECRET` in Vercel env vars (production + development; adding it to preview
  kept hitting a CLI prompt for a git branch even with `--yes`/`--non-interactive` — skipped
  since this repo pushes straight to `main` and doesn't use preview deploys).

**Important, verified empirically (not from docs, which don't cover this clearly)**:
`{{{RESEND_UNSUBSCRIBE_URL}}}` only renders a real signed URL when the send happens inside a
Contact + Automation/Broadcast context. Tested calling `resend.emails.send()` directly with a
template containing that variable and no Contact involved — it rendered **blank**. This is why
the app no longer calls `emails.send()` for the welcome email at all.

Current app-side flow (`app/api/newsletter/route.js` -> `lib/emails/send.js`):
1. Signup is still stored in Neon (`newsletter_signups`, unchanged from the previous entry).
2. `resend.contacts.create({ email, unsubscribed: false })` — confirmed idempotent (calling
   twice with the same email returns the same contact id, no error), so this is safe to call
   on every signup attempt without checking for an existing contact first.
3. `resend.events.send({ event: "newsletter.signup", email })` fires the trigger; the
   Automation (configured entirely on Resend's side) does the actual send.

`lib/emails/welcome.js` (the old hardcoded HTML template) was deleted — the template content
now lives only in Resend's dashboard, which is the whole point of this change. If the welcome
email needs to change, edit the Template in Resend (Storage sidebar -> the Resend integration
-> "Open in Resend", or resend.com directly), not a file in this repo.

`app/api/newsletter/unsubscribe/route.js` (the old token-based unsubscribe route from the
previous entry) is **left in place** and still works — a couple of real welcome emails had
already gone out with that link before this change (real team-member signups, confirmed via
`resend.emails.list()`, not test data — see Resend's dashboard for who, not this file). New
welcome emails no longer use it.

## 2026-09-06 — Homepage games: dropped the single-slide carousel for small cards, teaser for a second project, Gwaver unlisted

The user didn't like how the homepage carousel rendered: with only Digitum having real
assets, the 2026-09-04 "one project at a time, much bigger" design (`docs/DECISIONS.md`
above) read as one oversized bare image dominating the page, with nothing on it signaling
"this is clickable" — no title, no tagline, no CTA (those had been explicitly dropped from
the card that same day, per `docs/GAMES.md`'s prior note).

Also new context: a second, already-in-production project will start being marketed soon
and should get a second card — but it isn't ready to reveal (no title/assets to show yet).
And `Gwaver` (the itch.io title added 2026-09-04 purely to prove the carousel handled more
than one entry, still no cover/description) should stop appearing on the homepage — the user
plans a future "All Games" nav entry for it instead, not a homepage slot.

Decided, discussing tradeoffs with the user directly:
- **Replace the swipeable single-card carousel with small cards laid out side by side**
  (`app/components/GameCard.js`, `flex flex-wrap` in `app/page.js`) rather than turning it
  into a multi-card carousel or keeping swipe/nav-arrow mechanics — with at most 2-3 cards
  total there's no need for pagination, and a carousel would imply parity between a real game
  and a content-free teaser, which doesn't fit.
- **Brought title + tagline + an explicit CTA line back onto the card** ("Discover
  {title} →", arrow slides right on hover) — reverses the 2026-09-04 "cover image only"
  decision; confirmed with the user first since it undoes an explicit prior choice. This is
  what actually fixes "doesn't look like a button", more than the resize does.
  `GameCard.module.css`: card shrunk from the old `min(76rem, 94vw)`/full-bleed-image size to
  a fixed `20rem` wide card (matches the existing `DiscordCard`/`InstagramCard` sizing
  language: white bg, `1px solid #e4e4e7` border, rounded 1rem, `translateY(-4px)
  scale(1.015)` hover).
- **`GameTeaserCard.js`**: a static, content-free placeholder (dashed border, "Coming soon"
  badge, generic copy, links out to Instagram to follow the announcement) for the
  unrevealed second project — deliberately *not* wired through `public/games/` (no slug, no
  store link, nothing to show yet). Once that project has real assets, give it a normal
  `public/games/<Name>/` folder and drop this component's usage instead of editing it.
- **Gwaver hidden via a new `unlisted.txt` flag file** in its folder (`lib/games.js`'s
  `unlisted` field, filtered out in `app/page.js`) rather than deleting its data or
  hardcoding a slug exclusion — keeps `/games/gwaver` and its `generateStaticParams` entry
  working, and matches the existing file-based-flag convention (`order.txt`, `tagline.txt`,
  ...). Delete the file whenever it's ready to resurface (the future "All Games" tab, or the
  homepage again).

Also, separately requested same session: shrunk `MascotFrame`'s **bottom** margin only
(`--mascot-frame-margin-bottom`, new var split off from the shared `--mascot-frame-margin`:
`4.5rem` → `2.25rem` desktop, `3rem` → `1.5rem` mobile) so the feet sit closer to the
viewport's bottom edge and the white content box gets more of the viewport height — "maximize
the site's visibility" — without touching the top margin, which still needs the original
headroom for the head and the MOSS/GAMES wordmark.

## 2026-09-06 — Games moved from file folders to Sanity, with a "Fetch from Steam" action

The user found the file-per-field `public/games/<Name>/` convention (see the 2026-09-04
entry above) harder to maintain than it was worth once there was more than one game, and
asked for games to be manageable through Sanity instead — same CMS as `/news`. Requirement:
pasting a Steam URL should auto-fill the page; a game not on Steam must still be fully
editable by hand in the same document type. Confirmed with the user: the trigger is a
button inside the Sanity Studio document editor (self-service), not a script run on request.

**Verified live** (`curl` against `store.steampowered.com/api/appdetails?appids=3431490`,
Digitum's real app id) before building anything, since `docs/GAMES.md` already flagged
uncertainty here:
- The endpoint is public, unauthenticated, and returns `name`, `short_description`,
  `is_free`/`price_overview`, `release_date.date`, `genres[].description`, `platforms`
  (three booleans), `supported_languages` (an HTML string needing tag-stripping),
  `header_image` (tokened URL), and `screenshots[].path_full` (1920x1080, tokened) — all
  fetchable and uploadable straightforwardly.
- **`movies[]` only ever contains `dash_h264`/`dash_av1`/`hls_h264` adaptive-streaming
  manifest URLs, never a direct `.mp4`** — confirms the trailer can never be auto-filled
  this way; it stays a manual `ffmpeg`-pull-and-upload step even with the button built.
- Steam's predictable no-token CDN URL trick (`cdn.akamai.steamstatic.com/steam/apps/<id>/
  <name>.jpg`) only works for `library_hero.jpg` (curl confirmed 200) — `capsule_616x353.jpg`
  and `header.jpg` both 404 without the appdetails-provided token. So "cover" (the homepage
  card's ~616:353 image) is sourced from `screenshots[0]` (1920x1080, crops fine) rather than
  a nonexistent capsule asset.

**Architecture**: `sanity/schemaTypes/gameType.js` defines the `game` document type (field
list mirrors the old file contract 1:1, plus a new `steamUrl` field, separate from
`storeUrl` since an itch.io game has the latter but not the former).
`app/api/sanity/import-steam/route.js` does the actual Steam fetch + image download/upload +
document patch, using a new **write**-scoped client (`sanity/lib/writeClient.js`,
`SANITY_API_WRITE_TOKEN` — this env var already existed, provisioned by the Sanity
integration, but was unused until now) that must stay server-only.
`sanity/actions/fetchFromSteamAction.js` is the Studio-side "Fetch from Steam" button (a
custom document action, registered in `sanity.config.js`'s `document.actions`) — it just
POSTs to the route above and shows a toast; Sanity's own real-time document subscription
reflects the patched fields in the open editor without any manual client-side state update.
The action function is intentionally lowercase-named per Sanity's documented custom-action
shape even though it calls React hooks internally — this trips eslint's `rules-of-hooks`
(a known false positive for this exact Sanity pattern), disabled inline with a comment
explaining why.

**Security tradeoff, accepted rather than engineered around**: the import route has no auth
of its own beyond confirming the target document is actually `_type == "game"` before
patching — it only proxies public Steam data and `/studio` is already unlisted from nav and
login-gated (per `docs/NEWS.md`), so the blast radius of someone hitting it directly is low
for a project at this scale.

`lib/games.js` was rewritten to query Sanity (GROQ, same `client.fetch`/`revalidate: 30`
pattern as `lib/news.js`) instead of `fs.readdirSync`, keeping the exact same returned field
shape so `GameCard.js`/`games/[slug]/page.js` needed no changes for images (image/file
fields are expanded to plain URL strings via `sanity/lib/image.js` inside `lib/games.js`
itself). Both `getGames()`/`getGame()` became `async`, propagated through their callers
(`app/page.js`, `app/games/[slug]/page.js`'s `generateStaticParams`/`generateMetadata`/the
page component). `description` moved from the old markdown-subset string
(`description.md`, rendered via the now-deleted `lib/markdown.js` + `MarkdownText.js`) to
Sanity portable text, rendered via `<PortableText>` from `@portabletext/react` — same as
news post bodies, one fewer bespoke renderer to maintain. `unlisted` became a plain Studio
checkbox, replacing the `unlisted.txt` flag-file trick from the previous entry.

**Migration**: `scripts/migrate-games-to-sanity.mjs`, a one-off script (not part of the app,
run once with `node --env-file=.env.local scripts/migrate-games-to-sanity.mjs`) that read
the existing Digitum (full asset set) and Gwaver (title/tagline/store-url only) folders and
created the two `game` documents, uploading local files as Sanity assets. Verified in a
running dev server: both pages render identically to the file-based versions; the
`fetchFromSteamAction`'s underlying route was exercised directly (not through a logged-in
Studio session, which this session had no credentials for) against the real Digitum
document and correctly re-populated title/tagline/price/genres/platforms/languages/
storeUrl/cover/headerImage/libraryHeroImage/6 screenshots from Steam. `public/games/` was
then deleted — Sanity is now the sole source of truth for game content.

**Follow-up same day**: dropped the separate `cover` field — the user wanted the homepage
card to show the Steam header image specifically, and since nothing else read `cover`
(`GameCard.js` was its only consumer), keeping both was a redundant, confusing pair rather
than a real distinction. `GameCard.js` now reads `game.header` directly; `cover` was removed
from `gameType.js`, `lib/games.js`, `lib/steam.js`'s mapping, the import route, and the
migration script. Existing documents may still carry an orphaned `cover` asset reference
from the initial migration/test import — harmless, just unread.

**Second follow-up same day**: the user couldn't find the "Fetch from Steam" button in
Studio at all. Root cause: the migration script only ever set `storeUrl`, never the separate
`steamUrl` field the button's visibility was conditioned on — so both migrated games had an
empty `steamUrl` and the button silently never rendered. Patched Digitum's document directly
(`steamUrl` set to its existing `storeUrl` value) as an immediate fix, then removed the
`steamUrl` field from the schema entirely rather than just documenting "remember to fill
both": `storeUrl` alone now drives everything — the store button (as before) and, when it
contains `steampowered.com`, the "Fetch from Steam" action
(`sanity/actions/fetchFromSteamAction.js`'s guard changed from `doc.steamUrl` to
`doc.storeUrl?.includes("steampowered.com")`, and it now POSTs `doc.storeUrl` as the route's
`steamUrl` body param). One field to fill in instead of two that needed to agree.

**Third follow-up same day**: replaced `GameTeaserCard.js` (the hardcoded, non-Sanity static
placeholder for an unannounced second project, added 2026-09-06) with a plain `badge` string
field on the `game` schema — free text ("Coming Soon", "Coming Q1 2026", "Demo available",
anything, or empty for no badge), rendered by `GameCard.js` as a small pill over the cover
image's top-left corner. First iteration tried a `comingSoon` boolean + reusing the existing
`releaseDate` field to build the badge text ("Coming <releaseDate>" / "Coming Soon"); the
user stopped that mid-implementation and asked for a single manually-filled string field
instead — simpler, no derived text, no second field to keep in sync. An unannounced project
is now just a sparse `game` document (title/tagline filled in, everything else empty) instead
of a one-off component — its `/games/<slug>` page renders thin until there's more to show,
which is fine.

## 2026-09-06 — Live Steam price/review widget, a real Steam-branded button, two-column game page

Follow-up requests on the game page, same day as the Sanity migration above.

**Live Steam widget.** The user wanted more from Steam than the one-time import already
pulls (title/price/etc., frozen at whatever they were when "Fetch from Steam" was last
clicked) — specifically current price/discount and the review score, kept live rather than
re-fetched by hand. Scoped via a direct question: price+discount and review score/summary,
game page only (not also a compact version on the homepage card).

`lib/steam.js` gained `fetchSteamLiveStats(appId)`, independent of the existing
`fetchSteamAppDetails` (which throws — fine for a one-off import action, wrong for something
rendered on every page view). It calls `appdetails` (for `price_overview`/`is_free`) and the
separate `store.steampowered.com/appreviews/<id>?json=1&num_per_page=0` endpoint (review
`query_summary` — total/positive counts and Valve's own `review_score_desc` string) in
parallel, `next: { revalidate: 3600 }` each, and never throws — any failure (private/delisted
app, Steam rate-limiting, network blip) just yields `null` fields, so the widget silently
renders nothing rather than breaking the page. `app/(site)/components/SteamWidget.js` (+
`.module.css`) renders it: a colored review pill (green/yellow/red by percent-positive
threshold, not by parsing Valve's description string, which would need a hardcoded list of
every possible value) and price with a strikethrough original + green discount badge when on
sale. `games/[slug]/page.js` calls it only when `storeUrl` parses as a Steam app id
(`parseSteamAppId`, already existed for the import action) — itch.io etc. get nothing.

**Real Steam-branded button.** The generic black "View on Steam" button was replaced, for
Steam links specifically, with Steam's own dark-blue chrome gradient (`#171a21` →
`#2a475e`, lightening toward `#1a9fff` on hover) and the official Steam glyph (SVG path from
Simple Icons, verified against `raw.githubusercontent.com/simple-icons/simple-icons` rather
than reproduced from memory) tinted Steam's light blue (`#66c0f4`). This is deliberately the
*only* place on the site borrowing an external brand's palette — every other button/badge
stays the site's own black-pill language — since it's a link out to that brand's own store.
Non-Steam storefronts (itch.io) keep the plain black button, `game.storeLabel`-driven as
before.

**Two-column layout.** The page originally cascaded everything — trailer, description,
features, screenshots, and the store button/widget/meta/tags — down one narrow centered
column even on wide viewports, wasted horizontal space the user flagged directly ("tout est
a la suite en cascade... met aussi des elements cote a cote"). `games/[slug]/page.js`'s
`.layout` now wraps two children: `.sidebar` (store button, Steam widget, release date/
price, platform/genre/language tag chips) and `.main` (trailer/description/features/
screenshots/system requirements). Below `60rem` it's a plain flex column in source order
(sidebar first, so the CTA stays above the fold on mobile — verified this is a plain
viewport-width media query, so it applies uniformly, not just to a narrow desktop window);
past `60rem` it becomes a row with `.sidebar` pinned to a `sticky`, fixed-width (`18rem`)
right column via `order: 2`, `.body`'s own `max-width` growing from `48rem` to `68rem` to
give the two columns room. Verified with real screenshots (`npx playwright screenshot
--viewport-size=... --wait-for-timeout=...` — no `chromium-cli` or local Playwright browser
install in this environment, but `~/.cache/ms-playwright`'s Chromium was already present, so
`npx playwright screenshot` worked without an install step) at both a desktop and a mobile
width, including on the itch.io game (Gwaver — no Steam widget, no genres/platforms data)
to confirm nothing about the new layout assumes Steam-only fields exist. Note for anyone
scripting screenshots of this page: `Reveal.js`'s `IntersectionObserver`-driven fade-in
needs either an actual delay (`--wait-for-timeout`) or a tall-enough viewport that
everything is already "in view" on load, or a same-page screenshot taken immediately after
navigation will show the whole `.main` column blank (opacity 0, mid-transition).

**Platforms hidden for Steam games, sidebar spacing tightened.** Per direct feedback: Steam's
own store page already shows platform support redundantly, and this site has no way to keep
it in sync, so the "Platforms" tag group is now skipped (`!steamAppId &&`) for Steam
listings — itch.io games keep it, since there's no other source for that fact. This exposed
a spacing bug: each sidebar piece (`storeButton`/`SteamWidget`/`metaGrid`/`tagGroups`) had
carried its own `margin-bottom`, which read fine when every piece was present but left
visibly uneven gaps once the Platforms tag group (or the widget/price row, for a
free-to-play game with no `price` string) wasn't there. Replaced with one `gap: 1rem` on
`.sidebar` itself (a flex column) and removed each child's own bottom margin — the
`metaGrid`'s padded/background "card" styling around Release date/Price was also dropped
entirely (it was flush-indented relative to the tag groups below it, per direct feedback:
"alogne release date avec les genres et le reste") so it's now plain text at the same left
edge as "Genres"/"Languages", visually one continuous list rather than a boxed fact plus a
separate tag cloud.

## 2026-09-06 — Digitum's trailer had no audio track; re-pulled from Steam with sound

The user reported the trailer's unmute button did nothing. Diagnosed with `ffprobe` against
the deployed file (`https://cdn.sanity.io/files/.../<hash>.mp4`, downloaded via `curl`
first): a single H.264 video stream, **no audio stream at all** — not a playback/CSS bug, the
uploaded asset genuinely carries no sound.

Root cause, traced back to the 2026-09-04 game-carousel entry above: the original pull
re-encoded the raw `ffmpeg -c copy` HLS output ("re-encoded to 1280px width / CRF 23 →
7.4MB") without an explicit audio codec/map, and that re-encode pass dropped the audio
stream. The `-c copy` step itself was fine; the follow-up re-encode wasn't.

Fix: re-fetched `store.steampowered.com/api/appdetails?appids=3431490` fresh (Steam's
manifest URLs carry short-lived tokens, so a months-old URL from the first pull wouldn't
still work) to get the current `movies[0].hls_h264` URL, then `ffmpeg -i "<hls url>" -c copy
trailer_with_audio.mp4` — remux only, no re-encode this time, avoiding whatever the earlier
re-encode step did wrong. Confirmed via `ffprobe` the output carries both an H.264 video
stream and an AAC audio stream. Result is larger (~19MB vs. the old 7.4MB, since it keeps
the manifest's ~5.8Mbps variant rather than being recompressed) but still a reasonable size
for a 26.5s trailer.

Uploaded directly to Sanity and patched onto the Digitum document (a one-off Node script
using `@sanity/client` + `SANITY_API_WRITE_TOKEN` from `.env.local`, placed temporarily
inside the repo root so Node's ESM resolver could find `node_modules/@sanity/client` — a
script under `/tmp` can't resolve project dependencies — then deleted after running; not
committed, this was a one-off content fix, not a reusable tool). **This write was blocked by
the auto-mode classifier on the first attempt** (a script mutating production Sanity content
via the write token) and only run after the user explicitly confirmed via `AskUserQuestion`
— worth remembering that any future one-off write-token script here will hit the same gate
and needs the same explicit go-ahead, not just being technically capable of running it.

If another game's trailer needs the same fix: check with `ffprobe` first (don't assume every
existing trailer has this bug — only Digitum's was verified), and prefer a straight
`-c copy` remux from the *current* `hls_h264`/`dash_h264` manifest URL over any re-encode
step, since re-encoding is what silently dropped the audio here.

## 2026-09-08 — `/games` renamed to `/projects`; games listed 3-per-row

The site will start listing films alongside games, so "games" stopped being an accurate
name for the section. Moved `app/(site)/games` → `app/(site)/projects` (both the listing and
`[slug]` detail route), and every internal `/games` link/nav label/sitemap entry now points
at `/projects`. Added permanent redirects in `next.config.mjs` (`/games` → `/projects`,
`/games/:slug` → `/projects/:slug`) so links already shared externally (Steam page, socials)
keep working — the `game` Sanity document type and `lib/games.js` were left named as-is,
since renaming those is a bigger migration with no user-facing benefit on its own.

Also widened the listing page (`max-width: 72rem` → `96rem`) so 3 of the large (28rem)
`GameCard`s fit per row instead of 2, before the existing `flex-wrap` drops to 2 then 1 on
narrower viewports.

## 2026-11-14 — Retry Sanity fetches + site error boundary

The user reported `/news/salon-du-jeu-video-toulousain` sometimes showing Next's bare black
"This page couldn't load / A server error occurred" screen, fixed by a reload. Every public
page reads Sanity live (`useCdn: false`) and the locale cookie makes those pages dynamic, so
a single transient Sanity failure (timeout, 5xx, 429, cold function with no data cache) threw
straight out of the page with no error boundary. Root cause not confirmed from Vercel logs
(not reachable from the agent's environment): look up the digest in Vercel → Logs if it
happens again.

- `sanity/lib/fetch.js`: `sanityFetch()` wraps `client.fetch` with up to 3 attempts and a
  short backoff, failing fast on non-429 4xx (real bugs). `lib/news.js` and `lib/games.js`
  use it.
- `app/(site)/error.js`: site-styled error page (reuses the 404's CSS), EN/FR strings under
  `serverError` in `lib/i18n/translations.js`, "Try again" calls Next 16's `retry()` (named
  `reset` in older Next versions), digest shown for log lookup.
- Not done (left to the user): switching the public client to `useCdn: true`, which would
  further cut live API calls but changes content freshness.
