import { Router } from "express";

import * as authController from "./auth.controller";
import { registerSchema, loginSchema } from "./auth.validation";
import { validateBody } from "../../middlewares/validate";
import { authenticate } from "../../middlewares/auth.middleware";

/**
 * auth.routes.ts — the wiring only. Each line maps a METHOD + PATH to its
 * middleware chain and controller handler. No business logic ever lives here.
 */
const router = Router();

router.post("/register", validateBody(registerSchema), authController.register);
router.post("/login", validateBody(loginSchema), authController.login);
router.post("/refresh", authController.refresh);

// Protected: require a valid, non-revoked session.
router.post("/logout", authenticate, authController.logout);
router.get("/me", authenticate, authController.me);

export default router;
