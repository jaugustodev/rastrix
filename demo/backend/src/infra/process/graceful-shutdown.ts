import type { Logger } from "../../shared/logger.ts";
import { shutdownTelemetry } from "../observability/otel.ts";

export function onShutdown(stop: () => Promise<void>, logger: Logger): void {
  let stopping = false;

  const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
    if (stopping) {
      return;
    }
    stopping = true;
    logger.info({ signal }, "Shutting down");

    let exitCode = 0;
    try {
      await stop();
      logger.info("Shutdown complete");
    } catch (error) {
      exitCode = 1;
      logger.error({ err: error }, "Shutdown failed");
    }

    try {
      await shutdownTelemetry();
    } catch (error) {
      logger.error({ err: error }, "Telemetry shutdown failed");
    }

    process.exit(exitCode);
  };

  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
}
