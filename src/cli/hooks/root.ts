import { CliError } from "../../utils/errors.js";
import type { CommandMetadata } from "../commands/metadata.js";

export function runRootHooks(
  metadata: CommandMetadata,
  options: { json?: boolean; text?: boolean },
): void {
  if (options.json && options.text) {
    throw new CliError(
      "OUTPUT_MODE_CONFLICT",
      "Choose either --json or --text, not both.",
      {
        hint: "Use --json for Agent output or omit it for human-readable text.",
        exitCode: 2,
      },
    );
  }

  if (metadata.access === "write" && metadata.writePolicy === "deny") {
    throw new CliError(
      "SAFETY_POLICY_DENIED",
      "This operation is blocked by the active safety policy.",
      {
        hint: "The operation cannot be enabled with --yes. Review the configured safety policy.",
        exitCode: 3,
      },
    );
  }
}
