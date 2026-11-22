import type { ExtensionAPI, ExtensionCommandContext } from "@earendil-works/pi-coding-agent";

/**
 * pi-clear — restores the `/clear` spelling for "start a fresh session".
 *
 * Upstream renamed this command from `/clear` to `/new` in v0.29.0 (2025-12-25).
 * The plugin is a thin alias: `ctx.newSession()` is bound by the interactive
 * mode to the very same `runtimeHost.newSession()` call the built-in `/new`
 * uses, so both commands behave identically (same events, same session
 * replacement, same cleared transcript).
 */

export const CLEAR_COMMAND_NAME = "clear";

function describeError(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

function notify(
	ctx: ExtensionCommandContext,
	message: string,
	type: "info" | "warning" | "error" = "info",
): void {
	try {
		ctx.ui.notify(message, type);
	} catch {
		// A stale context after a session switch cannot show notifications.
	}
}

export default function piClear(pi: ExtensionAPI): void {
	pi.registerCommand(CLEAR_COMMAND_NAME, {
		description: "Clear the conversation and start a new session (alias of /new)",
		handler: async (_args, ctx) => {
			// Session replacement is only wired up in the interactive mode.
			// In print/json/rpc mode ctx.newSession() is a no-op.
			if (ctx.mode !== "tui") {
				notify(ctx, "/clear is only available in interactive mode", "warning");
				return;
			}

			let result: { cancelled: boolean } | undefined;
			try {
				result = await ctx.newSession({
					// Runs after the replacement: use the fresh context, the old one is stale.
					withSession: async (newCtx) => {
						notify(newCtx, "New session started");
					},
				});
			} catch (error) {
				notify(ctx, `Could not start a new session: ${describeError(error)}`, "error");
				return;
			}

			if (result?.cancelled) {
				// Another extension cancelled the switch via session_before_switch.
				notify(ctx, "New session cancelled");
			}
		},
	});
}
