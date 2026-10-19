/*
 * AppError lets services throw errors that already know
 * which HTTP status code the client should receive.
 *
 * The centralized error middleware translates these
 * into structured API responses.
 */
export class AppError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
  }
}
