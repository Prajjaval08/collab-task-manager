import { fileURLToPath } from "node:url";

import cors from "cors";
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";

import { env } from "./config/env.js";
import { errorHandler } from "./middleware/error.middleware.js";
import { notFoundHandler } from "./middleware/not-found.middleware.js";
import apiRoutes from "./routes/index.js";

const app = express();

/*
 * Serve the SPA frontend from the repo-root public/ directory.
 *
 * import.meta.url always resolves to this file's own location,
 * so the same expression works when running from src (tsx)
 * and from dist (node).
 */
const publicDir = fileURLToPath(new URL("../public", import.meta.url));

app.set("trust proxy", 1);

/*
 * Security headers (helmet)
 */
app.use(helmet());

/*
 * CORS — only the configured frontend origin may call the API.
 */
app.use(
  cors({
    origin: env.cors.origin,
  }),
);

app.use(express.json());

/*
 * Static frontend. Mounted before the API routes so "/" serves
 * the SPA; express.static only responds when a matching file
 * exists, everything else falls through to the API + 404.
 */
app.use(express.static(publicDir));

/*
 * Rate limiting.
 *
 * A general limit protects every API route from abuse,
 * and auth routes get a stricter limit to slow down
 * brute-force login attempts.
 */
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});

app.use("/api/", apiLimiter);
app.use("/api/v1/auth", authLimiter);

/*
 * All v1 routes, including /health, are mounted through
 * the API router.
 */
app.use("/api/v1", apiRoutes);

app.use(notFoundHandler);

app.use(errorHandler);

export default app;
