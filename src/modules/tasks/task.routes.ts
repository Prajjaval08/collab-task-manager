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

// All task routes require authentication
router.use(authenticate);

// Create task
router.post(
  "/:projectId/tasks",
  createTaskController,
);

// Get all tasks for a project
// Supports:
// ?page=1&limit=10
// ?status=TODO
// ?priority=HIGH
// ?status=IN_PROGRESS&priority=HIGH&page=1&limit=10
router.get(
  "/:projectId/tasks",
  getTasksController,
);

// Get single task
router.get(
  "/:projectId/tasks/:taskId",
  getTaskController,
);

// Update task
router.patch(
  "/:projectId/tasks/:taskId",
  updateTaskController,
);

// Delete task
router.delete(
  "/:projectId/tasks/:taskId",
  deleteTaskController,
);

export default router;