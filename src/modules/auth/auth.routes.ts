import { Router } from "express";

import { authenticate } from "../../middleware/auth.middleware.js";

import {
  loginController,
  meController,
  registerController,
} from "./auth.controller.js";

const router = Router();

router.post("/register", registerController);
router.post("/login", loginController);
router.get("/me", authenticate, meController);

export default router;