import { describe, expect, it } from "bun:test";
import {
	claimDevAutoSignIn,
	DEV_AUTO_SIGN_IN,
	DEV_SIGN_IN_ENABLED,
	devSignIn,
	isLoopbackUrl,
	resolveDevSessionToken,
	verifyDevSession,
} from "./dev-sign-in.ts";

const LOCAL = "http://localhost:3000";

function answering(status: number, body: unknown): typeof fetch {
	const reply = () =>
		Promise.resolve(
			new Response(JSON.stringify(body), {
				status,
				headers: { "content-type": "application/json" },
			})
		);
	return reply as unknown as typeof fetch;
}

describe("isLoopbackUrl", () => {
	it("accepts this machine only", () => {
		for (const url of [
			"http://localhost:3000",
			"http://LOCALHOST:3000/api",
			"http://127.0.0.1:3000",
			"http://[::1]:3000",
		]) {
			expect(isLoopbackUrl(url)).toBe(true);
		}
	});

	it("refuses real hosts and lookalikes", () => {
		for (const url of [
			"https://api.ryuhq.com",
			"http://localhost.ryuhq.com:3000",
			"http://127.0.0.1.nip.io:3000",
			"http://localhost@api.ryuhq.com",
			"http://127.0.0.2:3000",
			"http://192.168.1.10:3000",
		]) {
			expect(isLoopbackUrl(url)).toBe(false);
		}
	});

	it("refuses bad input", () => {
		for (const url of ["", "not a url", "localhost:3000", "//localhost"]) {
			expect(isLoopbackUrl(url)).toBe(false);
		}
	});
});

describe("resolveDevSessionToken", () => {
	it("refuses when dev sign-in is disabled, even with a token", () => {
		expect(() => resolveDevSessionToken(false, "token")).toThrow(
			"only works in a dev build"
		);
	});

	it("refuses when there is no token", () => {
		for (const raw of [undefined, "", "   "]) {
			expect(() => resolveDevSessionToken(true, raw)).toThrow(
				"No dev session yet"
			);
		}
	});

	it("returns the trimmed token", () => {
		expect(resolveDevSessionToken(true, " abc123 \n")).toBe("abc123");
	});
});

describe("verifyDevSession", () => {
	it("accepts a session the server knows", async () => {
		const seen: string[] = [];
		const record = (input: RequestInfo | URL, init?: RequestInit) => {
			seen.push(String(input));
			seen.push(new Headers(init?.headers).get("authorization") ?? "");
			return Promise.resolve(Response.json({ user: { id: "u1" } }));
		};
		await verifyDevSession("abc", LOCAL, record as unknown as typeof fetch);
		expect(seen).toEqual([`${LOCAL}/api/auth/get-session`, "Bearer abc"]);
	});

	it("rejects a session from an earlier server start", async () => {
		await expect(
			verifyDevSession("abc", LOCAL, answering(200, null))
		).rejects.toThrow("does not know this dev session");
		await expect(
			verifyDevSession("abc", LOCAL, answering(401, { message: "no" }))
		).rejects.toThrow("does not know this dev session");
	});

	it("reports a rate limit as such, not as a dead session", async () => {
		await expect(
			verifyDevSession("abc", LOCAL, answering(429, {}))
		).rejects.toThrow("HTTP 429");
	});

	it("never sends the token to a server that is not local", async () => {
		let called = false;
		const spy = () => {
			called = true;
			return Promise.resolve(Response.json({ user: { id: "u1" } }));
		};
		await expect(
			verifyDevSession(
				"abc",
				"https://api.ryuhq.com",
				spy as unknown as typeof fetch
			)
		).rejects.toThrow("only sent to a local server");
		expect(called).toBe(false);
	});
});

describe("outside a Vite dev server", () => {
	it("is disabled, so devSignIn rejects", async () => {
		expect(DEV_SIGN_IN_ENABLED).toBe(false);
		expect(DEV_AUTO_SIGN_IN).toBe(false);
		await expect(devSignIn()).rejects.toThrow("only works in a dev build");
	});
});

describe("claimDevAutoSignIn", () => {
	it("never starts when auto sign-in is off", () => {
		expect(claimDevAutoSignIn()).toBe(false);
		expect(claimDevAutoSignIn(false)).toBe(false);
	});

	it("starts once per page load", () => {
		expect(claimDevAutoSignIn(true)).toBe(true);
		expect(claimDevAutoSignIn(true)).toBe(false);
	});
});
