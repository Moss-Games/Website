import { client } from "./client";

const MAX_ATTEMPTS = 3;

// Every public page reads Sanity live (useCdn: false, see client.js), and
// the locale cookie makes those pages render per request, so a single
// transient API failure (timeout, 5xx, 429, dropped socket on a cold
// function) used to crash the whole page into Next's generic "This page
// couldn't load". Retries a couple of times with a short backoff before
// letting the error reach app/(site)/error.js.
export async function sanityFetch(query, params = {}, options = {}) {
  let lastError;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      return await client.fetch(query, params, options);
    } catch (error) {
      lastError = error;
      // A 4xx other than 429 is a real bug (bad query, bad token): retrying
      // won't help, fail fast so it shows up in the logs as-is.
      const status = error?.statusCode ?? error?.response?.statusCode;
      if (status && status >= 400 && status < 500 && status !== 429) break;
      if (attempt < MAX_ATTEMPTS) {
        console.warn(`[sanity] fetch failed (attempt ${attempt}/${MAX_ATTEMPTS}), retrying:`, error?.message);
        await new Promise((resolve) => setTimeout(resolve, 250 * attempt));
      }
    }
  }
  throw lastError;
}
