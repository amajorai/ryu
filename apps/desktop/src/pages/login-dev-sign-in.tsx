import { Button } from "@ryu/ui/components/button.tsx";
import { useCallback, useEffect, useState } from "react";

// The dev sign-in button on the login screen. Dev builds against a local
// server only (lib/dev-sign-in.ts); LoginPage mounts it next to the shared
// login block, so that block and the guest flow hold no dev code.
//
// The copy is English and never ships: keep it out of the catalog and away
// from the DOM localizer (`data-ryu-i18n="off"`).
// i18n-extract: off

export interface DevSignInButtonProps {
	/** Asked once on mount; true starts the sign-in without a click. */
	claimAutoStart: () => boolean;
	/** Signs the seeded dev account in; a rejection is shown under the button. */
	onSignIn: () => Promise<void>;
}

/** Runs the sign-in and returns what to show: null, or why it failed. */
export async function runDevSignIn(
	onSignIn: () => Promise<void>
): Promise<string | null> {
	try {
		await onSignIn();
		return null;
	} catch (error) {
		return error instanceof Error ? error.message : String(error);
	}
}

export function DevSignInButton({
	claimAutoStart,
	onSignIn,
}: DevSignInButtonProps) {
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const signIn = useCallback(async () => {
		setLoading(true);
		setError(await runDevSignIn(onSignIn));
		setLoading(false);
	}, [onSignIn]);

	useEffect(() => {
		if (claimAutoStart()) {
			signIn();
		}
	}, [claimAutoStart, signIn]);

	return (
		<div
			className="pointer-events-none absolute inset-x-0 bottom-6 flex flex-col items-center gap-2 px-6"
			data-ryu-i18n="off"
		>
			<Button
				className="pointer-events-auto"
				disabled={loading}
				onClick={signIn}
				size="sm"
				type="button"
				variant="outline"
			>
				{loading ? "Signing in as dev user…" : "Sign in as dev user"}
			</Button>
			{error ? (
				<p
					className="pointer-events-auto max-w-md text-center text-destructive text-xs"
					role="alert"
				>
					{error}
				</p>
			) : null}
		</div>
	);
}
