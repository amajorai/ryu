// The keys the local dev stack writes to `.env.development.local` on every
// start (apps/server/scripts/dev-seed-user.ts, scripts/dev-core-token.mjs).
//
// Vite lets `process.env` win over its env files, and Bun loads
// `.env.development.local` into `process.env` when it starts the Vite process.
// A dev server started under Bun therefore kept the token from its own start:
// after the local server restarted with a fresh database and a new session
// token, the page still signed in with the dead one. In a build the inherited
// copy could also be inlined into the bundle, although production mode never
// reads that file.
//
// Both Vite configs call this before Vite loads its env. In dev the file is
// then the only source, read again on every restart (Vite restarts when it
// changes); in a build the keys do not exist at all.
export const DEV_STACK_ENV_KEYS = [
	"VITE_RYU_DEV_SESSION_TOKEN",
	"VITE_RYU_DEV_CORE_TOKEN",
] as const;

/** Removes the dev stack's token keys from an inherited environment. */
export function dropInheritedDevStackEnv(
	env: Record<string, string | undefined> = process.env
): void {
	for (const key of DEV_STACK_ENV_KEYS) {
		Reflect.deleteProperty(env, key);
	}
}
