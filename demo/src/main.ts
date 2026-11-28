import { app } from "./app.js";
import { logger } from "./infra/monitoring/logger.js";

const port = Number(process.env.PORT ?? 3000);

app.listen(port, () => {
  logger.info(`Server running at http://localhost:${port}`);
});
