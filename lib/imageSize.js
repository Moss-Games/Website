// Display widths for the "Size" field on body images/carousels/mosaics
// (sanity/schemaTypes/sizeField.js). Values stay in sync with that field's
// option list. Returns an inline style: centered, capped to a share of the
// column ("full" or unset = untouched).
const WIDTHS = { small: "40%", medium: "65%", large: "85%" };

export function imageSizeStyle(size) {
  const maxWidth = WIDTHS[size];
  return maxWidth ? { maxWidth, marginInline: "auto" } : undefined;
}
