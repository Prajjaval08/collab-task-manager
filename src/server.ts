import "dotenv/config";

import app from "./app.js";
import { env } from "./config/env.js";

const server = app.listen(env.port, () => {
  console.log(`Server running on port ${env.port}`);
});

export default server;