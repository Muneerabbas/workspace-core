import { Router } from "express";
import { register } from "./auth.controller";

const router = Router();

// POST /auth/register
router.post("/register", register);

export default router;
