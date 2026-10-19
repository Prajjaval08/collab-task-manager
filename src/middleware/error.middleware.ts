import type { ErrorRequestHandler } from "express";

import { Prisma } from "../generated/prisma/client.js";
import { AppError } from "../utils/app-error.js";

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  console.error(err);

  /*
   * Errors thrown deliberately by services
   * already carry the right status code.
   */
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
    });
    return;
  }

  /*
   * Prisma errors that escape the service layer
   * (e.g. race conditions the pre-checks missed).
   */
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      res.status(409).json({
        success: false,
        message: "Resource already exists",
      });
      return;
    }

    if (err.code === "P2025") {
      res.status(404).json({
        success: false,
        message: "Resource not found",
      });
      return;
    }
  }

  /*
   * Malformed JSON bodies rejected by express.json().
   */
  if (err instanceof SyntaxError && "body" in err) {
    res.status(400).json({
      success: false,
      message: "Invalid JSON payload",
    });
    return;
  }

  res.status(500).json({
    success: false,
    message: "Internal server error",
  });
};
