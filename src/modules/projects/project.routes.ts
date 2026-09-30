import { Router } from "express";

import { authenticate } from "../../middleware/auth.middleware.js";

import {
  createProjectController,
  getProjectByIdController,
  getProjectsController,
} from "./project.controller.js";

const router = Router();

router.use(authenticate);

router.post("/", createProjectController);

router.get("/", getProjectsController);

router.get("/:id", getProjectByIdController);

export default router;