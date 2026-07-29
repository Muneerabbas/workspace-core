import { Router } from "express";

import authRoutes from "../modules/auth/auth.routes";

/**
 * Top-level router: a switchboard that mounts each feature module under its
 * path prefix. It composes routers only — it holds no handlers of its own.
 */
const router = Router();

router.get("/health", (_req, res) => {
  res.json({ success: true, message: "ok" });
});

router.use("/auth", authRoutes);

export default router;
