import { app } from "./api/app.ts";
import { logger } from "./infra/observability/logger.ts";
import { config } from "./infra/config.ts"

app.listen(config.port, () => {
  logger.info(`Server running at http://localhost:${config.port}`);
});
