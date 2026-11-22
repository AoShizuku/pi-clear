import { describe, expect, it, vi } from "vitest";
import type { ExtensionAPI, ExtensionCommandContext } from "@earendil-works/pi-coding-agent";

import piClear, { CLEAR_COMMAND_NAME } from "./index.js";

type CommandHandler = (args: string, ctx: ExtensionCommandContext) => Promise<void>;

interface Harness {
	run: (args?: string) => Promise<void>;
	description: () => string | undefined;
	newSession: ReturnType<typeof vi.fn>;
	notify: ReturnType<typeof vi.fn>;
	replacementNotify: ReturnType<typeof vi.fn>;
}

function createHarness(
	options: {
		mode?: ExtensionCommandContext["mode"];
		cancelled?: boolean;
		throwOnNewSession?: boolean;
	} = {},
) {
	const mode = options.mode ?? "tui";
	const commands = new Map<string, { description?: string; handler: CommandHandler }>();

	const pi = {
		registerCommand: (name: string, command: { description?: string; handler: CommandHandler }) => {
			commands.set(name, command);
		},
	} as unknown as ExtensionAPI;

	const notify = vi.fn();
	const replacementNotify = vi.fn();
	const cancelled = options.cancelled ?? false;
	const throwOnNewSession = options.throwOnNewSession ?? false;

	const replacementCtx = {
		mode,
		ui: { notify: replacementNotify },
	} as unknown as ExtensionCommandContext;

	const newSession = vi.fn(async (opts?: { withSession?: (ctx: ExtensionCommandContext) => Promise<void> }) => {
		if (throwOnNewSession) throw new Error("boom");
		if (opts?.withSession) await opts.withSession(replacementCtx);
		return { cancelled };
	});

	const ctx = {
		mode,
		ui: { notify },
		newSession,
	} as unknown as ExtensionCommandContext;

	piClear(pi);

	const command = commands.get(CLEAR_COMMAND_NAME);
	if (!command) throw new Error(`command /${CLEAR_COMMAND_NAME} was not registered`);

	return {
		run: (args = "") => command.handler(args, ctx),
		description: () => command.description,
		newSession,
		notify,
		replacementNotify,
	} satisfies Harness;
}

describe("pi-clear", () => {
	it("registers a /clear command", () => {
		const harness = createHarness();
		expect(harness.description()).toContain("/new");
	});

	it("starts a new session in the interactive mode", async () => {
		const harness = createHarness();
		await harness.run();

		expect(harness.newSession).toHaveBeenCalledTimes(1);
		// The confirmation goes through the replacement context, the old one is stale.
		expect(harness.replacementNotify).toHaveBeenCalledWith("New session started", "info");
		expect(harness.notify).not.toHaveBeenCalled();
	});

	it("reports a cancelled session switch", async () => {
		const harness = createHarness({ cancelled: true });
		await harness.run();

		expect(harness.newSession).toHaveBeenCalledTimes(1);
		expect(harness.notify).toHaveBeenCalledWith("New session cancelled", "info");
	});

	it("does nothing outside the interactive mode", async () => {
		const harness = createHarness({ mode: "rpc" });
		await harness.run();

		expect(harness.newSession).not.toHaveBeenCalled();
		expect(harness.notify).toHaveBeenCalledWith(
			"/clear is only available in interactive mode",
			"warning",
		);
	});

	it("ignores arguments", async () => {
		const harness = createHarness();
		await harness.run("some argument");

		expect(harness.newSession).toHaveBeenCalledTimes(1);
	});
});
