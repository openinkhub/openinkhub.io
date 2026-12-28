/**
 * Google "Client ID" (Web application) for Sign in with Google / One Tap on the home page.
 * It is public by design (it is sent to every browser); the client SECRET is never needed and must never be put here.
 * Used by tools/build.mjs (page) and functions/api/lead.js (token check). Empty = the Google box is not shown at all.
 */
export const GOOGLE_CLIENT_ID = "153072860218-4rscq4v3581gvbqi4r31rl5fi9fr19nj.apps.googleusercontent.com";

/** Show the Google box on the home page? Needs https://openinkhub.io as an authorised JavaScript origin of this client (checked 2026-12-29). */
export const GOOGLE_BOX = true;
