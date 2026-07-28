import { Router } from "express";

const router = Router();

router.get("/", (req, res) => {
    console.log("Backend is running 🚀");
  res.json({
    success: true,
    message: "Backend is running 🚀",
  });
});

export default router;
