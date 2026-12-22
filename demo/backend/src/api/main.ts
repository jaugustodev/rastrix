import { createContainer } from "./container.ts";
import { logger } from "../infra/observability/logger.ts";
import { config } from "./config.ts";

const { app } = createContainer(config);

app.listen(config.port, () => {
  logger.info(`Server running at http://localhost:${config.port}`);
});
