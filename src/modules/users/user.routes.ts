import { Router } from "express";

import { authenticate } from "../../middleware/auth.middleware.js";

import {
  createUserController,
  getUserByIdController,
  getUsersController,
} from "./user.controller.js";

const router = Router();

router.post("/", createUserController);

router.get("/", authenticate, getUsersController);

router.get("/:id", authenticate, getUserByIdController);

export default router;