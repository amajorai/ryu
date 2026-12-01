import { BACKEND_URL } from "./app-urls.ts";

// Dev-only sign-in for local stacks and automated E2E runs, so nobody has to
// approve a device code in a browser to get past the login screen.
//
// The local server's seed (apps/server/scripts/dev-seed-user.ts, run by
// scripts/dev-server.mjs on every start) creates a verified dev account, mints
// a desktop session for it in the local database, and writes the token to
// apps/desktop/.env.development.local (gitignored). Vite reloads on that file.
//
// Three locks keep it out of anything real:
// 1. `import.meta.env.DEV` is false in every `vite build` / `tauri build`, so
//    release and nightly bundles never offer it (Vite folds the constant), and
//    `.env.development.local` is never read in production mode.
// 2. The backend must be a loopback address, so a dev build pointed at
//    api.ryuhq.com does not offer it either.
// 3. The token is only valid on the local dev database that minted it.
//
// The copy here is English and never ships, so it stays out of the catalog.
// i18n-extract: off

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function isLoopbackUrl(url: string): boolean {
	try {
		return LOOPBACK_HOSTS.has(new URL(url).hostname);
	} catch {
		return false;
	}
}

export const DEV_SIGN_IN_ENABLED =
	import.meta.env.DEV === true && isLoopbackUrl(BACKEND_URL);

/** True when the login screen should sign in on its own (VITE_RYU_DEV_AUTO_SIGN_IN=1). */
export const DEV_AUTO_SIGN_IN =
	DEV_SIGN_IN_ENABLED && import.meta.env.VITE_RYU_DEV_AUTO_SIGN_IN === "1";

let autoSignInClaimed = false;

/**
 * True once per page load. A token the server rejects sends the app back to
 * the login screen; without this the screen would sign in again in a loop and
 * trip the server's rate limit. A new token reloads the page (Vite restarts
 * on the env file), which resets it.
 */
export function claimDevAutoSignIn(auto: boolean = DEV_AUTO_SIGN_IN): boolean {
	if (!auto || autoSignInClaimed) {
		return false;
	}
	autoSignInClaimed = true;
	return true;
}

/** The seeded token, or an error that says how to get one. */
export function resolveDevSessionToken(
	enabled: boolean,
	rawToken: string | undefined
): string {
	if (!enabled) {
		throw new Error(
			"Dev sign-in only works in a dev build against a local server."
		);
	}
	const token = rawToken?.trim();
	if (!token) {
		throw new Error(
			"No dev session yet. Start the local server (bun run dev:server) or run bun run dev:seed-user."
		);
	}
	return token;
}

function hasUser(body: unknown): boolean {
	if (typeof body !== "object" || body === null || !("user" in body)) {
		return false;
	}
	return typeof body.user === "object" && body.user !== null;
}

/**
 * Asks the server whether it still knows the session. Every local server start
 * uses a fresh database, so a token from an earlier start is dead; adopting it
 * would only bounce the app back to the login screen.
 */
export async function verifyDevSession(
	token: string,
	backendUrl: string,
	fetchImpl: typeof fetch = fetch
): Promise<void> {
	if (!isLoopbackUrl(backendUrl)) {
		throw new Error("The dev session is only sent to a local server.");
	}
	const response = await fetchImpl(`${backendUrl}/api/auth/get-session`, {
		headers: { Authorization: `Bearer ${token}` },
	});
	if (!response.ok && response.status !== 401 && response.status !== 403) {
		throw new Error(
			`The local server answered HTTP ${response.status} to the dev session check. Try again in a moment.`
		);
	}
	const body: unknown = response.ok
		? await response.json().catch(() => null)
		: null;
	if (!hasUser(body)) {
		throw new Error(
			"The local server does not know this dev session (it restarted with a fresh database). Start bun run dev:server again or run bun run dev:seed-user."
		);
	}
}

/** Returns the seeded dev session's bearer token once the local server accepts it. */
export async function devSignIn(): Promise<string> {
	const token = resolveDevSessionToken(
		DEV_SIGN_IN_ENABLED,
		import.meta.env.VITE_RYU_DEV_SESSION_TOKEN
	);
	await verifyDevSession(token, BACKEND_URL);
	return token;
}
