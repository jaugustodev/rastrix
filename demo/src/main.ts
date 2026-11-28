import { app } from "./app.ts";
import { logger } from "./infra/monitoring/logger.ts";
import { config } from "./config.ts"

app.listen(config.port, () => {
  logger.info(`Server running at http://localhost:${config.port}`);
});
