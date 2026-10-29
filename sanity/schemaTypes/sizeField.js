import { defineField } from "sanity";

// Shared "Size" sub-field for body images, carousels and mosaics, so a
// block can be shown narrower than the text column instead of always full
// width (the image editor's crop only changes which part is kept, not how
// big it's displayed). Optional: unset means full width. Widths live in
// lib/imageSize.js.
export const sizeField = defineField({
  name: "size",
  type: "string",
  title: "Display size",
  description: "How wide this is shown on the page (centered). Defaults to full width.",
  options: {
    list: [
      { title: "Small (40%)", value: "small" },
      { title: "Medium (65%)", value: "medium" },
      { title: "Large (85%)", value: "large" },
      { title: "Full width", value: "full" },
    ],
    layout: "radio",
    direction: "horizontal",
  },
  initialValue: "full",
});
