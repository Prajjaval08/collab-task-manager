import { Response } from "express";

import prisma from "../../config/prisma.js";

import { AuthenticatedRequest } from "../../middleware/auth.middleware.js";

import {
  createTask,
  deleteTask,
  getTaskById,
  getTasksByProject,
  updateTask,
} from "./task.service.js";

export const createTaskController = async (
  req: AuthenticatedRequest,
  res: Response,
) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
  }

  const { projectId } = req.params;
  const { title, description } = req.body;

  if (!projectId || Array.isArray(projectId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid project ID",
    });
  }

  if (
  typeof title !== "string" ||
  title.trim().length === 0
) {
  return res.status(400).json({
    success: false,
    message: "Task title is required",
  });
}

  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      ownerId: req.user.id,
    },
  });

  if (!project) {
    return res.status(404).json({
      success: false,
      message: "Project not found",
    });
  }

  const task = await createTask({
  title: title.trim(),
  description,
  projectId,
});

  return res.status(201).json({
    success: true,
    message: "Task created successfully",
    data: task,
  });
};

export const getTasksController = async (
  req: AuthenticatedRequest,
  res: Response,
) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
  }

  const { projectId } = req.params;

  if (!projectId || Array.isArray(projectId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid project ID",
    });
  }

  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      ownerId: req.user.id,
    },
  });

  if (!project) {
    return res.status(404).json({
      success: false,
      message: "Project not found",
    });
  }

  const {
    status,
    priority,
    page = "1",
    limit = "10",
  } = req.query;

  const parsedPage = Number(page);
  const parsedLimit = Number(limit);

  if (
    !Number.isInteger(parsedPage) ||
    !Number.isInteger(parsedLimit) ||
    parsedPage < 1 ||
    parsedLimit < 1 ||
    parsedLimit > 100
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid pagination parameters",
    });
  }

  const validStatuses = [
    "TODO",
    "IN_PROGRESS",
    "DONE",
  ] as const;

  const validPriorities = [
    "LOW",
    "MEDIUM",
    "HIGH",
  ] as const;

  /*
   * Validate status
   */
  if (
    status !== undefined &&
    (
      Array.isArray(status) ||
      !validStatuses.includes(
        status as (typeof validStatuses)[number],
      )
    )
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid task status",
    });
  }

  /*
   * Validate priority
   */
  if (
    priority !== undefined &&
    (
      Array.isArray(priority) ||
      !validPriorities.includes(
        priority as (typeof validPriorities)[number],
      )
    )
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid task priority",
    });
  }

  /*
   * Convert query parameters to typed values.
   *
   * We deliberately don't pass undefined properties
   * because exactOptionalPropertyTypes is enabled.
   */
  const taskStatus =
    typeof status === "string"
      ? (status as "TODO" | "IN_PROGRESS" | "DONE")
      : undefined;

  const taskPriority =
    typeof priority === "string"
      ? (priority as "LOW" | "MEDIUM" | "HIGH")
      : undefined;

  const options = {
    page: parsedPage,
    limit: parsedLimit,

    ...(taskStatus !== undefined && {
      status: taskStatus,
    }),

    ...(taskPriority !== undefined && {
      priority: taskPriority,
    }),
  };

  const result = await getTasksByProject(
    projectId,
    options,
  );

  return res.status(200).json({
    success: true,
    data: result.tasks,
    pagination: {
      page: result.page,
      limit: result.limit,
      total: result.total,
      totalPages: result.totalPages,
    },
  });
};

export const getTaskController = async (
  req: AuthenticatedRequest,
  res: Response,
) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
  }

  const { projectId, taskId } = req.params;

  if (
    !projectId ||
    Array.isArray(projectId) ||
    !taskId ||
    Array.isArray(taskId)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid project or task ID",
    });
  }

  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      ownerId: req.user.id,
    },
  });

  if (!project) {
    return res.status(404).json({
      success: false,
      message: "Project not found",
    });
  }

  const task = await getTaskById(
    taskId,
    projectId,
  );

  if (!task) {
    return res.status(404).json({
      success: false,
      message: "Task not found",
    });
  }

  return res.status(200).json({
    success: true,
    data: task,
  });
};

export const updateTaskController = async (
  req: AuthenticatedRequest,
  res: Response,
) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
  }

  const { projectId, taskId } = req.params;

  if (
    !projectId ||
    Array.isArray(projectId) ||
    !taskId ||
    Array.isArray(taskId)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid project or task ID",
    });
  }

  // Check project ownership
  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      ownerId: req.user.id,
    },
  });

  if (!project) {
    return res.status(404).json({
      success: false,
      message: "Project not found",
    });
  }

  // Check task belongs to this project
  const task = await getTaskById(taskId, projectId);

  if (!task) {
    return res.status(404).json({
      success: false,
      message: "Task not found",
    });
  }

  const {
    title,
    description,
    status,
    priority,
  } = req.body;

  // Validate title
  if (
    title !== undefined &&
    (typeof title !== "string" || title.trim().length === 0)
  ) {
    return res.status(400).json({
      success: false,
      message: "Task title cannot be empty",
    });
  }

  // Validate status
  const validStatuses = [
    "TODO",
    "IN_PROGRESS",
    "DONE",
  ] as const;

  if (
    status !== undefined &&
    (
      typeof status !== "string" ||
      !validStatuses.includes(
        status as (typeof validStatuses)[number],
      )
    )
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid task status",
    });
  }

  // Validate priority
  const validPriorities = [
    "LOW",
    "MEDIUM",
    "HIGH",
  ] as const;

  if (
    priority !== undefined &&
    (
      typeof priority !== "string" ||
      !validPriorities.includes(
        priority as (typeof validPriorities)[number],
      )
    )
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid task priority",
    });
  }

  // Build update data
  const updateData = {
    ...(title !== undefined && {
      title: title.trim(),
    }),

    ...(description !== undefined && {
      description,
    }),

    ...(status !== undefined && {
      status: status as
        | "TODO"
        | "IN_PROGRESS"
        | "DONE",
    }),

    ...(priority !== undefined && {
      priority: priority as
        | "LOW"
        | "MEDIUM"
        | "HIGH",
    }),
  };

  // Prevent empty PATCH request
  if (Object.keys(updateData).length === 0) {
    return res.status(400).json({
      success: false,
      message: "At least one field is required to update",
    });
  }

  const updated = await updateTask(
    taskId,
    projectId,
    updateData,
  );

  if (!updated) {
    return res.status(404).json({
      success: false,
      message: "Task not found",
    });
  }

  return res.status(200).json({
    success: true,
    message: "Task updated successfully",
    data: updated,
  });
};

export const deleteTaskController = async (
  req: AuthenticatedRequest,
  res: Response,
) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
  }

  const { projectId, taskId } = req.params;

  if (
    !projectId ||
    Array.isArray(projectId) ||
    !taskId ||
    Array.isArray(taskId)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid project or task ID",
    });
  }

  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      ownerId: req.user.id,
    },
  });

  if (!project) {
    return res.status(404).json({
      success: false,
      message: "Project not found",
    });
  }

  const task = await getTaskById(
    taskId,
    projectId,
  );

  if (!task) {
    return res.status(404).json({
      success: false,
      message: "Task not found",
    });
  }

  await deleteTask(
    taskId,
    projectId,
  );

  return res.status(200).json({
    success: true,
    message: "Task deleted successfully",
  });
};