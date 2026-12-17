import { createContainer } from "./container.ts";
import { logger } from "./infra/observability/logger.ts";
import { config } from "./shared/config.ts";

if (config.openRouter.apiKey === "") {
  throw new Error("OPENROUTER_API_KEY is not set. Copy .env.example to .env and add your key.");
}

const { app } = createContainer(config);

app.listen(config.port, () => {
  logger.info(`Agent running at http://localhost:${config.port}`);
  logger.info(`Models: ${config.openRouter.models.join(", ")}`);
  logger.info(`Provider sort: ${JSON.stringify(config.openRouter.provider.sort)}`);
});
