export type Awaitable<T> = T | PromiseLike<T>;

export type PhaseName = "setup" | "exercise" | "verify" | "teardown";
export type PhaseStatus = "passed" | "failed" | "skipped";

export interface EventContext {
	runId: string;
	producerId: string;
	attemptId: string;
	testId: string;
	title: string;
}

export interface EventError {
	name: string;
	message: string;
	stack?: string;
}

interface EventBase extends EventContext {
	v: 1;
	seq: number;
	timestamp: string;
}

export interface AttemptStartedEvent extends EventBase {
	kind: "attempt.start";
}

export interface AttemptEndedEvent extends EventBase {
	kind: "attempt.end";
	reportingFailed?: true;
	status: Exclude<PhaseStatus, "skipped">;
	error?: EventError;
}

export interface PhaseStartedEvent extends EventBase {
	kind: "phase.start";
	phase: PhaseName;
}

export interface PhaseEndedEvent extends EventBase {
	kind: "phase.end";
	phase: PhaseName;
	status: PhaseStatus;
	durationMs: number;
	reason?: string;
	error?: EventError;
}

interface ResourceOperation {
	preparationId?: string;
	resourceId: number;
	label: string;
	operation: "acquire" | "release" | "defer";
}

interface ResourceStartedEvent extends EventBase, ResourceOperation {
	kind: "resource.start";
}

interface ResourceEndedEvent extends EventBase, ResourceOperation {
	kind: "resource.end";
	status: "passed" | "failed";
	durationMs: number;
}

interface SharedPreparation {
	kind: "shared.prepare";
	preparationId: string;
	status: "passed" | "failed";
	durationMs: number;
}

interface SharedUse {
	kind: "shared.use";
	preparationId: string;
	mode: "wait" | "reuse";
	waitMs: number;
}

export type TestmintEvent =
	| (EventBase & SharedPreparation)
	| (EventBase & SharedUse)
	| ResourceStartedEvent
	| ResourceEndedEvent
	| AttemptStartedEvent
	| AttemptEndedEvent
	| PhaseStartedEvent
	| PhaseEndedEvent;

export type EventPayload =
	| SharedPreparation
	| SharedUse
	| Omit<ResourceStartedEvent, keyof EventBase>
	| Omit<ResourceEndedEvent, keyof EventBase>
	| Omit<AttemptStartedEvent, keyof EventBase>
	| Omit<AttemptEndedEvent, keyof EventBase>
	| Omit<PhaseStartedEvent, keyof EventBase>
	| Omit<PhaseEndedEvent, keyof EventBase>;

/** Observational only: a sink can never alter test execution. */
export interface EventSink {
	emit(event: TestmintEvent): void | PromiseLike<void>;
}

export interface PhaseTools {
	readonly signal: AbortSignal;
}

export interface CleanupTools extends PhaseTools {}

export interface ResourceScope {
	using<T>(
		name: string,
		acquire: () => Awaitable<T>,
		release: (resource: T, tools: CleanupTools) => Awaitable<unknown>,
	): Promise<T>;
	defer(
		name: string,
		release: (tools: CleanupTools) => Awaitable<unknown>,
	): void;
}

export interface SetupTools extends PhaseTools {
	readonly scope: ResourceScope;
}

export interface ExerciseTools extends PhaseTools {
	readonly scope: ResourceScope;
}

export interface TestmintDefinition<Input, Output> {
	setup: (tools: SetupTools) => Awaitable<Input>;
	exercise: (input: Input, tools: ExerciseTools) => Awaitable<Output>;
	verify: (
		output: Output,
		input: Input,
		tools: PhaseTools,
	) => Awaitable<unknown>;
	teardown?: (input: Input, tools: CleanupTools) => Awaitable<unknown>;
}

export interface TemplateDefinition<Context, Input, Output>
	extends Omit<TestmintDefinition<Input, Output>, "setup"> {
	setup: (context: Context, tools: SetupTools) => Awaitable<Input>;
}

export interface MintTemplateOptions<Shared, Args extends unknown[] = []> {
	shared: (...args: Args) => Awaitable<Shared>;
	attempt?: never;
}

export interface HookedMintTemplateOptions<
	Shared,
	Context,
	Args extends unknown[] = [],
	Parent extends unknown[] = [],
> {
	shared: (...args: Args) => Awaitable<Shared>;
	attempt: AttemptHooks<
		Context,
		[shared: Shared, tools: SetupTools, ...Parent]
	>;
}

export interface AttemptOnlyMintTemplateOptions<Context> {
	shared?: never;
	attempt: AttemptHooks<Context, [tools: SetupTools]>;
}

interface AttemptHooks<Context, Args extends unknown[]> {
	before: (...args: Args) => Awaitable<Context>;
	after?: (context: Context, tools: CleanupTools) => Awaitable<unknown>;
}

export interface SharedTools {
	readonly scope: ResourceScope;
}

type RegistrationPrimitive =
	undefined | null | boolean | number | string | bigint | symbol;

// Explicit mint type arguments leave the registrar result at its default.
// Keep ordinary synchronous return values without the permissive plain void rule.
export type SynchronousRegistration =
	// biome-ignore lint/suspicious/noConfusingVoidType: Runner hooks such as afterAll return void.
	void | RegistrationPrimitive | (object & { then?: RegistrationPrimitive });

export type RegisterDisposal<Result = SynchronousRegistration> = ((
	dispose: () => Promise<void>,
) => Result) &
	(Extract<Result, PromiseLike<unknown>> extends never ? unknown : never);

export type ExtensionArgs<
	Shared,
	Managed extends boolean,
> = Managed extends true
	? [parent: Shared, tools: SharedTools]
	: [parent: Shared];

export interface ConfiguredMint<
	Shared,
	Context,
	Managed extends boolean,
	Result,
> {
	<Input, Output>(
		definition: TemplateDefinition<Context, Input, Output>,
	): Result;
	dispose(): Promise<void>;
	extend<ChildContext>(options: {
		shared?: never;
		attempt: AttemptHooks<ChildContext, [parent: Context, tools: SetupTools]>;
	}): ConfiguredMint<Shared, ChildContext, Managed, Result>;
	extend<Child, ChildContext>(
		options: HookedMintTemplateOptions<
			Child,
			ChildContext,
			ExtensionArgs<Shared, Managed>,
			[parent: Context]
		>,
	): ConfiguredMint<Child, ChildContext, Managed, Result>;
	extend<Child>(
		options: MintTemplateOptions<Child, ExtensionArgs<Shared, Managed>>,
	): ConfiguredMint<Child, Child, Managed, Result>;
}

type TemplateBinder<Context> = <Input, Output>(
	candidate: TemplateDefinition<Context, Input, Output>,
) => ValidatedDefinition<Input, Output>;

export interface TemplateBinding {
	bind: TemplateBinder<unknown>;
	dispose: () => Promise<void>;
	extend: (options: unknown) => TemplateBinding;
}

/**
 * A snapshot from {@link validateDefinition}. A plain object can also
 * satisfy this type without ever passing validation.
 */
export type ValidatedDefinition<Input, Output> = Readonly<
	TestmintDefinition<Input, Output>
>;

export interface ExecuteOptions {
	signal?: AbortSignal;
	/**
	 * Respect runner cancellation between phases and await active work and cleanup.
	 * Continuing after runner cancellation is deprecated and will end in 13.0.
	 */
	cancellation?: "respect-runner";
	sink?: EventSink;
	eventContext?: EventContext;
	/** Supplies a producer-wide event sequence when reporting spans attempts. */
	nextEventSequence?: () => number;
	/** Lets a runner present an awaited Testmints phase in its native UI. */
	executePhase?: <T>(
		phase: PhaseName,
		callback: () => Awaitable<T>,
	) => Awaitable<T>;
}

export function validateCancellation(value: unknown): void {
	if (value !== undefined && value !== "respect-runner") {
		throw new TypeError(
			'Expected cancellation to be "respect-runner" or omitted.',
		);
	}
}

const phaseKeys = new Set(["setup", "exercise", "verify", "teardown"]);
const templateOptionKeys = new Set(["shared", "attempt"]);
const attemptHookKeys = new Set(["before", "after"]);
type UntypedCallback = (...arguments_: unknown[]) => unknown;

function isDefinitionCandidate(
	value: unknown,
): value is Record<string, unknown> {
	return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validateKeys(
	candidate: Record<string, unknown>,
	allowed: ReadonlySet<string>,
	kind: string,
): void {
	for (const key of Object.keys(candidate)) {
		if (!allowed.has(key)) {
			throw new TypeError(`Unknown Testmint ${kind} key: ${key}`);
		}
	}
}

function requiredCallback(
	definition: Record<string, unknown>,
	phase: "setup" | "exercise" | "verify",
): UntypedCallback {
	const callback = definition[phase];
	if (typeof callback !== "function") {
		throw new TypeError(
			`Testmint definition requires a callable ${phase} phase.`,
		);
	}
	return (...arguments_) => callback(...arguments_);
}

function optionalCallback(
	definition: Record<string, unknown>,
): UntypedCallback | undefined {
	const callback = definition.teardown;
	if (callback === undefined) return undefined;
	if (typeof callback !== "function") {
		throw new TypeError("Testmint teardown must be a function when provided.");
	}
	return (...arguments_) => callback(...arguments_);
}

/**
 * Use a plain object. Validation checks its own enumerable string keys
 * and required callbacks before setup runs. A runner can validate at
 * registration and reuse the returned snapshot for each attempt.
 * Callbacks run as ordinary functions without a `this` receiver.
 */
export function validateDefinition<Input, Output>(
	candidate: TestmintDefinition<Input, Output>,
): ValidatedDefinition<Input, Output>;
export function validateDefinition(
	candidate: unknown,
): ValidatedDefinition<unknown, unknown> {
	return validatePhases(candidate, (setup, tools) => setup(tools));
}

function validatePhases(
	candidate: unknown,
	runSetup: (setup: UntypedCallback, tools: SetupTools) => unknown,
): ValidatedDefinition<unknown, unknown> {
	if (!isDefinitionCandidate(candidate)) {
		throw new TypeError("A Testmint definition must be an object.");
	}

	const definition = candidate;
	validateKeys(definition, phaseKeys, "definition");
	const setup = requiredCallback(definition, "setup");
	const exercise = requiredCallback(definition, "exercise");
	const verify = requiredCallback(definition, "verify");
	const teardown = optionalCallback(definition);
	const validated = {
		setup: (tools: SetupTools) => runSetup(setup, tools),
		exercise: (input: unknown, tools: ExerciseTools) => exercise(input, tools),
		verify: (output: unknown, input: unknown, tools: PhaseTools) =>
			verify(output, input, tools),
	};

	return Object.freeze(
		teardown === undefined
			? validated
			: {
					...validated,
					teardown: (input: unknown, tools: CleanupTools) =>
						teardown(input, tools),
				},
	);
}

export function createTemplate<Shared, Context>(
	options: HookedMintTemplateOptions<Shared, Context>,
): TemplateBinder<Context>;
export function createTemplate<Shared>(
	options: MintTemplateOptions<Shared>,
): TemplateBinder<Shared>;
export function createTemplate(options: unknown) {
	return bindTemplate(options).bind;
}

export function bindTemplate(
	options: unknown,
	registerDisposal?: RegisterDisposal<unknown>,
): TemplateBinding {
	if (
		registerDisposal !== undefined &&
		typeof registerDisposal !== "function"
	) {
		throw new TypeError("A Testmint disposal registrar must be callable.");
	}
	const template = new TemplateLifetime(
		options,
		registerDisposal !== undefined,
	);
	const binding = template.binding();
	const registration = registerDisposal?.(binding.dispose);
	if (isPromiseLike(registration)) {
		// Creation rejects the invalid registrar synchronously. Observe any later rejection.
		void Promise.resolve(registration).catch(() => undefined);
		throw new TypeError(
			"A Testmint disposal registrar must register synchronously.",
		);
	}
	return binding;
}

function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
	return (
		((typeof value === "object" && value !== null) ||
			typeof value === "function") &&
		"then" in value &&
		typeof value.then === "function"
	);
}

function validateInitializer(options: unknown, isRoot: boolean) {
	const candidate = isDefinitionCandidate(options) ? options : {};
	validateKeys(candidate, templateOptionKeys, "template option");
	const { shared, attempt } = candidate;
	const hooks = validateAttemptHooks(attempt, isRoot && shared === undefined);
	if (shared === undefined && hooks !== undefined) {
		return { prepare: undefined, hooks };
	}
	if (typeof shared !== "function") {
		throw new TypeError(
			"A Testmint template requires a callable shared initializer or attempt hooks.",
		);
	}
	return {
		prepare: (...args: unknown[]): unknown => shared(...args),
		hooks,
	};
}

class TemplateLifetime {
	readonly #initializer: ReturnType<typeof validateInitializer>;
	#scope: CleanupScope | undefined;
	readonly #active = new Set<Promise<void>>();
	readonly #children = new Set<TemplateLifetime>();
	#preparation: Promise<unknown> | undefined;
	#preparationId: string | undefined;
	#settled = false;
	#disposal: Promise<void> | undefined;
	readonly #writes: Promise<void>[] = [];

	constructor(
		options: unknown,
		private readonly managed: boolean,
		private readonly parent?: TemplateLifetime,
	) {
		this.#initializer = validateInitializer(options, parent === undefined);
	}

	binding(): TemplateBinding {
		const template = this;
		function bind<Input, Output>(
			candidate: TemplateDefinition<unknown, Input, Output>,
		): ValidatedDefinition<Input, Output>;
		function bind(candidate: unknown): ValidatedDefinition<unknown, unknown> {
			return validatePhases(candidate, async (setup, tools) => {
				tools.signal.throwIfAborted();
				template.#begin(tools.scope);
				return setup(await template.#enter(tools), tools);
			});
		}
		return {
			bind,
			dispose: () => this.#dispose(),
			extend: (options) => {
				this.#assertOpen();
				const child = new TemplateLifetime(options, this.managed, this);
				this.#children.add(child);
				return child.binding();
			},
		};
	}

	#assertOpen(): void {
		if (this.#disposal !== undefined) {
			throw new Error("Cannot use a disposed Testmint template.");
		}
		if (this.parent !== undefined) this.parent.#assertOpen();
	}

	#begin(scope: ResourceScope): void {
		this.#assertOpen();
		let finish: () => void = () => undefined;
		const active = new Promise<void>((resolve) => {
			finish = resolve;
		});
		scope.defer("template attempt", () => {
			this.#active.delete(active);
			finish();
		});
		this.#active.add(active);
	}

	#prepare(emitter?: EventEmitter): Promise<unknown> {
		this.#preparation ??= Promise.resolve().then(() =>
			this.#initialize(emitter),
		);
		return this.#preparation;
	}

	async #initialize(emitter?: EventEmitter): Promise<unknown> {
		const { prepare } = this.#initializer;
		const args: unknown[] = [];
		if (this.parent !== undefined) args.push(await this.parent.#prepare());
		if (prepare === undefined) return args[0];
		if (this.managed) {
			this.#scope = new CleanupScope(
				this.#preparationId ? emitter : undefined,
				this.#preparationId,
			);
			args.push({ scope: this.#scope });
		}
		const started = performance.now();
		const finish = (status: SharedPreparation["status"]) => {
			if (emitter && this.#preparationId)
				void emitter.emit({
					kind: "shared.prepare",
					preparationId: this.#preparationId,
					status,
					durationMs: performance.now() - started,
				});
		};
		try {
			const value = await prepare(...args);
			finish("passed");
			return value;
		} catch (error) {
			finish("failed");
			const cleanupErrors = await this.#releaseResources();
			if (cleanupErrors.length === 0) throw error;
			throw new AggregateError(
				[error, ...cleanupErrors],
				"Testmint shared preparation and cleanup failed.",
			);
		} finally {
			this.#settled = true;
		}
	}

	async #shared(scope: ResourceScope) {
		const emitter = scope instanceof CleanupScope ? scope.emitter : undefined;
		if (!emitter || !this.#initializer.prepare) return this.#prepare();

		this.#preparationId ??= emitter.newPreparationId();
		const preparationId = this.#preparationId;
		const mode = this.#settled ? "reuse" : "wait";
		const started = performance.now();
		try {
			return await this.#prepare(emitter);
		} finally {
			if (preparationId)
				void emitter.emit({
					kind: "shared.use",
					preparationId,
					mode,
					waitMs: mode === "wait" ? performance.now() - started : 0,
				});
		}
	}

	async #enter(tools: SetupTools): Promise<unknown> {
		const parent =
			this.parent === undefined ? [] : [await this.parent.#enter(tools)];
		tools.signal.throwIfAborted();
		const shared = await this.#shared(tools.scope);
		tools.signal.throwIfAborted();
		const { hooks } = this.#initializer;
		if (hooks === undefined) return shared;

		const context = await (this.#initializer.prepare === undefined
			? hooks.before(parent[0], tools)
			: hooks.before(shared, tools, ...parent));
		const { after } = hooks;
		if (after !== undefined) {
			tools.scope.defer("template after", (cleanup) => after(context, cleanup));
		}
		tools.signal.throwIfAborted();
		return context;
	}

	async #releaseResources() {
		const scope = this.#scope;
		if (!scope) return [];
		this.#scope = undefined;
		const errors = await scope.close(cleanupTools());
		if (scope.emitter) this.#writes.push(scope.emitter.flush());
		return errors;
	}

	async #dispose(): Promise<void> {
		try {
			await this.#beginClose();
		} finally {
			// A sink may need the parent to close before it can finish a child write.
			await Promise.all(this.#writes);
		}
	}

	#beginClose(): Promise<void> {
		this.#disposal ??= Promise.resolve().then(() => this.#close());
		return this.#disposal;
	}

	async #close(): Promise<void> {
		const errors: unknown[] = [];
		for (const child of [...this.#children].reverse()) {
			try {
				await child.#beginClose();
			} catch (error) {
				errors.push(error);
			}
			this.#writes.push(...child.#writes);
		}
		await Promise.all(this.#active);
		errors.push(...(await this.#releaseResources()));
		if (this.parent !== undefined) this.parent.#children.delete(this);
		if (errors.length === 1) throw errors[0];
		if (errors.length > 1)
			throw new AggregateError(errors, "Testmint template disposal failed.");
	}
}

function validateAttemptHooks(candidate: unknown, toolsOnly: boolean) {
	if (candidate === undefined) return undefined;
	const hooks = isDefinitionCandidate(candidate) ? candidate : {};
	validateKeys(hooks, attemptHookKeys, "template attempt hook");
	const { before, after } = hooks;
	if (
		typeof before !== "function" ||
		(after !== undefined && typeof after !== "function")
	) {
		throw new TypeError(
			"Testmint template attempt hooks require a callable before hook and an optional callable after hook.",
		);
	}
	return {
		before: (
			context: unknown,
			tools: SetupTools,
			...parent: unknown[]
		): unknown =>
			toolsOnly ? before(tools) : before(context, tools, ...parent),
		after:
			typeof after === "function"
				? (context: unknown, tools: CleanupTools): unknown =>
						after(context, tools)
				: undefined,
	};
}

function cleanupTools(): CleanupTools {
	return { signal: new AbortController().signal };
}

class CleanupScope implements ResourceScope {
	#nextId = 0;

	constructor(
		readonly emitter?: EventEmitter,
		private readonly preparationId?: string,
	) {}

	readonly #releases: Array<{
		operation: ResourceOperation | undefined;
		release: (tools: CleanupTools) => Awaitable<unknown>;
	}> = [];
	readonly #pending = new Set<Promise<unknown>>();
	#closing = false;

	using<T>(
		name: string,
		acquire: () => Awaitable<T>,
		release: (resource: T, tools: CleanupTools) => Awaitable<unknown>,
	): Promise<T> {
		this.assertOpen();
		const operation = this.operation(name, "acquire");
		let startedAt = 0;
		const pending = Promise.resolve()
			.then(() => {
				startedAt = this.start(operation);
				return acquire();
			})
			.then(
				(resource) => {
					this.#releases.push({
						operation: operation && { ...operation, operation: "release" },
						release: (tools) => release(resource, tools),
					});
					this.end(operation, startedAt, "passed");
					return resource;
				},
				(error) => {
					this.end(operation, startedAt, "failed");
					throw error;
				},
			);
		this.#pending.add(pending);
		void pending
			.finally(() => this.#pending.delete(pending))
			.catch(() => undefined);
		return pending;
	}

	defer(
		name: string,
		release: (tools: CleanupTools) => Awaitable<unknown>,
	): void {
		this.assertOpen();
		this.#releases.push({ operation: this.operation(name, "defer"), release });
	}

	async close(tools: CleanupTools): Promise<unknown[]> {
		if (this.#closing) return [];
		this.#closing = true;
		await Promise.allSettled([...this.#pending]);
		const errors: unknown[] = [];
		for (const registration of [...this.#releases].reverse()) {
			const startedAt = this.start(registration.operation);
			try {
				await registration.release(tools);
				this.end(registration.operation, startedAt, "passed");
			} catch (error) {
				this.end(registration.operation, startedAt, "failed");
				errors.push(error);
			}
		}
		return errors;
	}

	private operation(label: string, operation: ResourceOperation["operation"]) {
		if (!this.emitter) return undefined;
		return {
			...(this.preparationId && { preparationId: this.preparationId }),
			resourceId: ++this.#nextId,
			label: typeof label === "string" ? label : "",
			operation,
		};
	}

	private start(operation: ResourceOperation | undefined) {
		if (!operation) return 0;
		void this.emitter?.emit({ kind: "resource.start", ...operation });
		return performance.now();
	}

	private end(
		operation: ResourceOperation | undefined,
		startedAt: number,
		status: "passed" | "failed",
	) {
		if (operation)
			void this.emitter?.emit({
				kind: "resource.end",
				...operation,
				status,
				durationMs: performance.now() - startedAt,
			});
	}

	private assertOpen(): void {
		if (this.#closing)
			throw new Error(
				"Cannot acquire or defer a resource after cleanup has begun.",
			);
	}
}

function eventError(error: unknown): EventError {
	try {
		if (error instanceof Error) {
			return {
				name: error.name,
				message: error.message,
				...(error.stack === undefined ? {} : { stack: error.stack }),
			};
		}
		return { name: "Error", message: String(error) };
	} catch {
		return { name: "Error", message: "Unprintable error" };
	}
}

class EventEmitter {
	#sequence = 0;
	#pending = Promise.resolve();
	#failed = false;

	constructor(
		private readonly sink: EventSink | undefined,
		private readonly context: EventContext | undefined,
		private readonly nextSequence: (() => number) | undefined,
	) {}

	flush() {
		return this.#pending;
	}

	newPreparationId() {
		try {
			return crypto.randomUUID();
		} catch {
			this.#failed = true;
			return undefined;
		}
	}

	emit(event: EventPayload): Promise<void> {
		const sink = this.sink;
		if (!sink) return this.#pending;
		try {
			const complete: TestmintEvent = {
				...(this.context ?? {
					runId: "local",
					producerId: "local",
					attemptId: "local",
					testId: "local",
					title: "local",
				}),
				...event,
				v: 1,
				seq: this.nextSequence?.() ?? this.#sequence++,
				timestamp: new Date().toISOString(),
			} as TestmintEvent;
			// Serialize writes without making acquisition or disposal wait on a sink.
			this.#pending = this.#pending.then(async () => {
				if (complete.kind === "attempt.end" && this.#failed)
					complete.reportingFailed = true;
				try {
					await sink.emit(complete);
				} catch {
					this.#failed = true;
				}
			});
		} catch {
			this.#failed = true;
		}
		return this.#pending;
	}
}

const cancelledPhase = Symbol("runner cancelled");

async function runPhase<T>(
	phase: PhaseName,
	emitter: EventEmitter,
	callback: () => Awaitable<T>,
	executePhase: ExecuteOptions["executePhase"],
	cancellation?: AbortSignal,
): Promise<
	{ ok: true; value: T } | { ok: false; error: unknown; skipReason?: string }
> {
	async function cancelled() {
		const skipReason = "runner cancelled";
		await skipPhase(emitter, phase, skipReason);
		return { ok: false as const, error: cancellation?.reason, skipReason };
	}

	if (cancellation?.aborted) return cancelled();
	const startedAt = performance.now();
	await emitter.emit({ kind: "phase.start", phase });
	try {
		if (cancellation?.aborted) return cancelled();
		// A native step can wait before invoking the callback.
		const action = cancellation
			? (): Awaitable<T | typeof cancelledPhase> =>
					cancellation.aborted ? cancelledPhase : callback()
			: callback;
		const value = await (executePhase === undefined
			? callback()
			: executePhase(phase, action));
		if (value === cancelledPhase) return cancelled();
		await emitter.emit({
			kind: "phase.end",
			phase,
			status: "passed",
			durationMs: performance.now() - startedAt,
		});
		return { ok: true, value };
	} catch (error) {
		await emitter.emit({
			kind: "phase.end",
			phase,
			status: "failed",
			durationMs: performance.now() - startedAt,
			error: eventError(error),
		});
		return { ok: false, error };
	}
}

async function skipPhase(
	emitter: EventEmitter,
	phase: PhaseName,
	reason: string,
): Promise<void> {
	await emitter.emit({
		kind: "phase.end",
		phase,
		status: "skipped",
		durationMs: 0,
		reason,
	});
}

/**
 * Run one attempt with the result of {@link validateDefinition}.
 * Passing a raw definition bypasses validation and can silently skip
 * a misspelled teardown.
 */
export async function executeDefinition<Input, Output>(
	definition: ValidatedDefinition<Input, Output>,
	options: ExecuteOptions = {},
): Promise<void> {
	const policy = options.cancellation;
	validateCancellation(policy);
	const emitter = new EventEmitter(
		options.sink,
		options.eventContext,
		options.nextEventSequence,
	);
	const scope = new CleanupScope(options.sink ? emitter : undefined);
	const signal = options.signal ?? new AbortController().signal;
	const cancellation = policy === "respect-runner" ? signal : undefined;
	const setupTools: SetupTools = { signal, scope };
	const exerciseTools: ExerciseTools = { signal, scope };
	const phaseTools: PhaseTools = { signal };
	const cleanup = cleanupTools();
	let completedSetup: { input: Input } | undefined;
	let failure: { error: unknown } | undefined;
	const cleanupErrors: unknown[] = [];

	await emitter.emit({ kind: "attempt.start" });

	const setup = await runPhase(
		"setup",
		emitter,
		() => definition.setup(setupTools),
		options.executePhase,
		cancellation,
	);
	if (setup.ok) {
		const input = setup.value;
		completedSetup = { input };
		const exercise = await runPhase(
			"exercise",
			emitter,
			() => definition.exercise(input, exerciseTools),
			options.executePhase,
			cancellation,
		);
		if (exercise.ok) {
			const verify = await runPhase(
				"verify",
				emitter,
				() => definition.verify(exercise.value, input, phaseTools),
				options.executePhase,
				cancellation,
			);
			if (!verify.ok) failure = verify;
		} else {
			failure = exercise;
			await skipPhase(
				emitter,
				"verify",
				exercise.skipReason ?? "exercise failed",
			);
		}
	} else {
		failure = setup;
		const reason = setup.skipReason ?? "setup failed";
		await skipPhase(emitter, "exercise", reason);
		await skipPhase(emitter, "verify", reason);
	}

	async function cleanupAttempt() {
		if (completedSetup && definition.teardown) {
			try {
				await definition.teardown(completedSetup.input, cleanup);
			} catch (error) {
				cleanupErrors.push(error);
			}
		}
		cleanupErrors.push(...(await scope.close(cleanup)));
	}

	let cleaning: Promise<void> | undefined;
	const teardown = await runPhase(
		"teardown",
		emitter,
		async () => {
			cleaning ??= cleanupAttempt();
			await cleaning;
			if (cleanupErrors.length === 1) throw cleanupErrors[0];
			if (cleanupErrors.length > 1)
				throw new AggregateError(cleanupErrors, "Testmint cleanup failed.");
		},
		options.executePhase,
	);
	if (cleaning === undefined) {
		if (!teardown.ok) cleanupErrors.push(teardown.error);
		await cleanupAttempt();
	} else if (!teardown.ok) {
		await cleaning;
		if (cleanupErrors.length === 0) cleanupErrors.push(teardown.error);
	}

	// Cleanup has settled. Cancellation can still fail the attempt until this verdict.
	if (cancellation?.aborted) failure ??= { error: cancellation.reason };
	const errors =
		failure === undefined ? cleanupErrors : [failure.error, ...cleanupErrors];
	const failed = errors.length > 0;
	const finalError =
		errors.length > 1
			? new AggregateError(errors, "Testmint execution and cleanup failed.")
			: errors[0];
	await emitter.emit({
		kind: "attempt.end",
		status: failed ? "failed" : "passed",
		...(failed ? { error: eventError(finalError) } : {}),
	});
	if (failed) throw finalError;
}
