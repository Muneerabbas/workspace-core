import express from "express";
import helmet from "helmet";
import cors from "cors";
import morgan from "morgan";
import cookieParser from "cookie-parser";

import routes from "./routes";
import { errorHandler } from "./middlewares/error.middleware";
import { auditWriter } from "./middlewares/audit.middleware";
import { env } from "./config/env";

/**
 * app.ts — assembles the Express application (middleware + routes + error
 * handler). It does NOT bind a port; server.ts does that. Keeping the two
 * separate lets tests import `app` and exercise routes without opening a socket.
 */
const app = express();

// Security & parsing
app.use(helmet());
app.use(cors({ origin: true, credentials: true })); // credentials → allow the refresh cookie
app.use(express.json());
app.use(cookieParser());

if (env.NODE_ENV !== "test") {
  app.use(morgan("dev"));
}

// Audit engine: sets up the per-request event buffer + writes on success.
app.use(auditWriter);

// Feature routes
app.use("/api", routes);

// 404 for unmatched routes, then the central error handler (must be LAST).
app.use((_req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});
app.use(errorHandler);

export default app;
