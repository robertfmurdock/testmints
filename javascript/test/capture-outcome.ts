type Outcome<T> = { ok: true; value: T } | { ok: false; error: unknown };

export async function captureOutcome<T>(
	action: () => T | PromiseLike<T>,
): Promise<Outcome<T>> {
	try {
		return { ok: true, value: await action() };
	} catch (error) {
		return { ok: false, error };
	}
}

// For verification of the original error, including rejections with no reason.
export function failureOf(outcome: Outcome<unknown>) {
	if (outcome.ok)
		throw new Error("Expected the action to fail, but it succeeded.");
	return outcome.error;
}
