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
 * Hosts like Render terminate TLS at a proxy and forward
 * requests with X-Forwarded-For. Trust the first proxy hop
 * so req.ip reflects the real client — express-rate-limit
 * requires this to attribute limits correctly.
 */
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
