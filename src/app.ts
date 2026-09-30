import express from "express";

import { errorHandler } from "./middleware/error.middleware.js";
import { notFoundHandler } from "./middleware/not-found.middleware.js";
import healthRoutes from "./modules/health/health.routes.js";

const app = express();

app.use(express.json());

app.use("/api/v1/health", healthRoutes);

app.use(notFoundHandler);

app.use(errorHandler);

export default app;
