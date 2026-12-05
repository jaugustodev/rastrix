import { createContainer } from "./container.ts";
import { config } from "./shared/config.ts";

if (config.openRouter.apiKey === "") {
  throw new Error("OPENROUTER_API_KEY is not set. Copy .env.example to .env and add your key.");
}

const { app } = createContainer(config);

app.listen(config.port, () => {
  console.info(`Agent running at http://localhost:${config.port}`);
  console.info(`Models: ${config.openRouter.models.join(", ")}`);
  console.info(`Provider sort: ${JSON.stringify(config.openRouter.provider.sort)}`);
});
