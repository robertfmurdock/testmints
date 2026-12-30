import {
	type AttemptOnlyMintTemplateOptions,
	bindTemplate,
	type ConfiguredMint,
	type HookedMintTemplateOptions,
	type MintTemplateOptions,
	type RegisterDisposal,
	type SharedTools,
	type SynchronousRegistration,
	type TemplateBinding,
	type TemplateDefinition,
	type ValidatedDefinition,
} from "./core.js";

export interface CreateMint<Result> {
	<Shared, Context, Registration = SynchronousRegistration>(
		options: HookedMintTemplateOptions<Shared, Context, [SharedTools]>,
		registerDisposal: RegisterDisposal<Registration>,
	): ConfiguredMint<Shared, Context, true, Result>;
	<Shared, Registration = SynchronousRegistration>(
		options: MintTemplateOptions<Shared, [SharedTools]>,
		registerDisposal: RegisterDisposal<Registration>,
	): ConfiguredMint<Shared, Shared, true, Result>;
	<Shared, Context>(
		options: HookedMintTemplateOptions<Shared, Context>,
	): ConfiguredMint<Shared, Context, false, Result>;
	<Shared>(
		options: MintTemplateOptions<Shared>,
	): ConfiguredMint<Shared, Shared, false, Result>;
	<Context, Registration = SynchronousRegistration>(
		options: AttemptOnlyMintTemplateOptions<Context>,
		registerDisposal: RegisterDisposal<Registration>,
	): ConfiguredMint<undefined, Context, true, Result>;
	<Context>(
		options: AttemptOnlyMintTemplateOptions<Context>,
	): ConfiguredMint<undefined, Context, false, Result>;
}

// The runner decides whether binding failures throw at registration or reject the test.
export function mintFactory<Result>(
	adapt: <Input, Output>(
		bind: () => ValidatedDefinition<Input, Output>,
	) => Result,
): CreateMint<Result> {
	function configuredMint(
		binding: TemplateBinding,
	): ConfiguredMint<unknown, unknown, boolean, Result> {
		function mint<Input, Output>(
			definition: TemplateDefinition<unknown, Input, Output>,
		) {
			return adapt(() => binding.bind(definition));
		}

		return Object.assign(mint, {
			dispose: binding.dispose,
			extend: (options: unknown) => configuredMint(binding.extend(options)),
		});
	}

	return function createMint(
		options: unknown,
		registerDisposal?: RegisterDisposal<unknown>,
	) {
		return configuredMint(bindTemplate(options, registerDisposal));
	};
}
