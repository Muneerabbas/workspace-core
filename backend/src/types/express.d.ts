import "express";

/**
 * The authenticated context attached by the `authenticate` middleware.
 * Present only on routes guarded by that middleware.
 */
declare global {
  namespace Express {
    interface Request {
      auth?: {
        userId: string;
        sessionId: string;
        activeOrganizationId: string | null;
      };
    }
  }
}

export {};
