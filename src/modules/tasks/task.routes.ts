import { Router } from "express";

import { authenticate } from "../../middleware/auth.middleware.js";

import {
  createTaskController,
  deleteTaskController,
  getTaskController,
  getTasksController,
  updateTaskController,
} from "./task.controller.js";

const router = Router();

router.use(authenticate);

router.post("/:projectId/tasks", createTaskController);

router.get("/:projectId/tasks", getTasksController);

router.get(
  "/:projectId/tasks/:taskId",
  getTaskController,
);

router.patch(
  "/:projectId/tasks/:taskId",
  updateTaskController,
);

router.delete(
  "/:projectId/tasks/:taskId",
  deleteTaskController,
);

export default router;