import "server-only";

/** Which published version of BRIXA answers; empty on one's own computer. */
export const VERSION = process.env.VERCEL_DEPLOYMENT_ID ?? process.env.VERCEL_GIT_COMMIT_SHA ?? "";
