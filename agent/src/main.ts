import { createContainer } from "./container.ts";
import { config } from "./shared/config.ts";

const { app } = createContainer();

app.listen(config.port, () => {
  console.log(`Agent running at http://localhost:${config.port}`);
});