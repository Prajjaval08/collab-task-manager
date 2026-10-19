import app from "./app.js";
import { env } from "./config/env.js";
import prisma from "./config/prisma.js";
import redisClient from "./config/redis.js";

const startServer = async () => {
  try {
    await redisClient.connect();

    console.log("Redis connected successfully");

    const server = app.listen(env.port, () => {
      console.log(`Server running on port ${env.port}`);
    });

    let shuttingDown = false;

    const shutdown = async () => {
      if (shuttingDown) {
        return;
      }

      shuttingDown = true;

      console.log("Shutting down server...");

      /*
       * Force exit if graceful shutdown hangs
       * (e.g. keep-alive connections that never close).
       */
      const forceExit = setTimeout(() => {
        console.error("Graceful shutdown timed out, forcing exit");
        process.exit(1);
      }, 10_000);

      server.close(async () => {
        await redisClient.quit();
        await prisma.$disconnect();

        console.log("Redis and database disconnected");

        clearTimeout(forceExit);
        process.exit(0);
      });
    };

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);

    process.on("unhandledRejection", (reason) => {
      console.error("Unhandled rejection:", reason);
      void shutdown();
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();
