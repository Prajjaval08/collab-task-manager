import { createClient } from "redis";

import { env } from "./env.js";

const redisClient = createClient({
  url: env.redis.url,
});

redisClient.on("error", (error) => {
  console.error("Redis Client Error:", error);
});

export default redisClient;