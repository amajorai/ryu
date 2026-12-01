import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { DevSignInButton, runDevSignIn } from "./login-dev-sign-in.tsx";

const never = () => false;
const noop = () => Promise.resolve();

test("the dev button has its own label, not the guest one", () => {
	const html = renderToStaticMarkup(
		<DevSignInButton claimAutoStart={never} onSignIn={noop} />
	);

	expect(html).toContain("Sign in as dev user");
	expect(html).not.toContain("Try Ryu without an account");
	expect(html).not.toContain('role="alert"');
});

test("the dev copy is kept away from the DOM localizer", () => {
	const html = renderToStaticMarkup(
		<DevSignInButton claimAutoStart={never} onSignIn={noop} />
	);

	expect(html).toContain('data-ryu-i18n="off"');
});

test("a finished sign-in shows nothing", async () => {
	expect(await runDevSignIn(noop)).toBeNull();
});

test("a failed sign-in returns the reason to show", async () => {
	expect(
		await runDevSignIn(() => Promise.reject(new Error("No dev session yet.")))
	).toBe("No dev session yet.");
	expect(await runDevSignIn(() => Promise.reject("offline"))).toBe("offline");
});
