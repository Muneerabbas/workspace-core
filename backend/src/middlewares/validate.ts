import type { RequestHandler } from "express";
import type { ZodType } from "zod";

/**
 * Generic request-body validator. A route passes its schema; on success the
 * parsed (and coerced/trimmed) data replaces req.body, on failure the ZodError
 * is forwarded to the central error handler.
 */
export const validateBody =
  (schema: ZodType): RequestHandler =>
  (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      next(result.error);
      return;
    }
    req.body = result.data;
    next();
  };
