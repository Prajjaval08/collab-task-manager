import app from "./app.js";
import { env } from "./config/env.js";
import redisClient from "./config/redis.js";

const startServer = async () => {
  try {
    await redisClient.connect();

    console.log("Redis connected successfully");

    const server = app.listen(env.port, () => {
      console.log(`Server running on port ${env.port}`);
    });

    const shutdown = async () => {
      console.log("Shutting down server...");

      server.close(async () => {
        await redisClient.quit();

        console.log("Redis disconnected");

        process.exit(0);
      });
    };

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();