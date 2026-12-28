# JavaScript and TypeScript conventions

Use the [shared testing guide](../../agents.d/context/TESTING.md) for
choosing what to preserve, arranging examples and reviewing the suite.
These decisions apply to the npm package.

## Runner registration

Keep Vitest registration visible with `test(name, mint(definition))` in
runtime tests unless the runner makes it impossible. When a lower-level API is the subject,
exercise it inside a mint. See the [executor examples](../test/core.test.ts).
Playwright owns its [fixture registration](../test/playwright.primary.spec.ts).

## Make tests easy to read and hard to accidentally bypass

Accept the whole definition at registration so there is no final `.run()` call to forget.

Favor ordinary functions, plain data, and local helpers over hidden templates, inherited fixtures,
or mutable global test state. Reuse infrastructure through explicit helpers that accept ownership;
keep scenario inputs and expected behavior in the individual test.

Do not bundle or inspect assertion libraries. Users keep their runner and assertions; Testmints
only awaits ordinary throw/reject semantics and preserves native errors and diffs.

## Own the lifecycle honestly

The executor owns complete definitions, phase sequencing, awaited returned work, resource lifetime,
and cleanup ordering. Runner adapters own registration and runner-specific integration. Reporting is
observational and must never turn a failure into a pass, replace the original error, or prevent
cleanup.

Resources acquired with `scope.using()` remain available through verification and are released in
reverse acquisition order. Pair acquisition and release at the same point. Use `scope.defer()` only
when there is no natural acquired resource to pair with cleanup. Preserve the primary failure and
retain teardown/release failures rather than hiding them.

Keep shared restoration in ordinary runner lifecycle hooks. Scoped cleanup is for resources owned
by one scenario; adopting Testmints does not require repeating suite cleanup in every setup.

Await the subject's completion, or use a bounded wait for its observable result when completion is
not directly available. A tick, event-loop pump, or advance of controlled time does not establish
completion of unrelated asynchronous work. Keep actions outside retrying assertion callbacks.

Make narrow guarantees and prove them. Awaiting a phase cannot discover arbitrary detached promises
or forcibly stop ignored work; do not imply otherwise. A public capability should have a concrete,
desirable executable example before it earns its place.

## Show known limits where they matter

A limit is easiest to respect when the code states it. Take the first option that works.

1. Remove the limit if that is cheap.
2. Make the code and its output admit it. A result such as `"unknown"` or `"cannot match file"`
   tells users and maintainers the same thing. A well-named function, type or outcome is better than
   a comment when the name fits what the code does.
3. Comment on the line responsible, starting with `Known limit:`. Say what goes wrong, when, and what
   would remove it.
4. Tell users in the README when they have to act on it.

Don’t keep a separate list, because it will drift from the code. Test the honest behavior users need
and leave the limit itself out of the assertions, so that removing it doesn’t break the test.

Writing a limit down doesn’t settle it. Give one its own card when it is worth fixing.

## TypeScript should prevent ordinary mistakes

Treat the TypeScript API as a real contract, not documentation. Public typed APIs should accept only
valid input, infer phase data without explicit generics in ordinary examples, and reject incompatible
data flow at compile time. Keep runtime validation for JavaScript and untyped boundaries.

Do not add permissive overloads merely to simplify tests. Keep deliberate type suppression tightly
scoped to tests that model an untyped runtime boundary. Prefer type guards, narrow helper functions,
and explicit return types over assertions (`as`); a cluster of assertions is a signal to improve the
types or validation boundary.

Maintain compiler fixtures alongside runtime tests for inference and rejection behavior.

## Keep the first slice small

Every addition must make representative tests materially clearer, harder to misuse, safer around
async/resource lifetime, or more observable. Prefer existing language and runner facilities over a
new abstraction. Do not add assertion integration, global templates, a standalone runner, hosted
storage, or broad reporting infrastructure without evidence that the smaller design falls short.

When a behavior is deferred, do not leak a half-promise into the public API. Document the limitation
plainly and add the capability only when its lifecycle, errors, and examples are understood.
