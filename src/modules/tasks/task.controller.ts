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

  if (!title) {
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
    title,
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

  const tasks = await getTasksByProject(projectId);

  return res.status(200).json({
    success: true,
    data: tasks,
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

  const task = await getTaskById(taskId, projectId);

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

  const task = await getTaskById(taskId, projectId);

  if (!task) {
    return res.status(404).json({
      success: false,
      message: "Task not found",
    });
  }

  const { title, description, status, priority } = req.body;

  const updated = await updateTask(taskId, projectId, {
    title,
    description,
    status,
    priority,
  });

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

  const task = await getTaskById(taskId, projectId);

  if (!task) {
    return res.status(404).json({
      success: false,
      message: "Task not found",
    });
  }

  await deleteTask(taskId, projectId);

  return res.status(200).json({
    success: true,
    message: "Task deleted successfully",
  });
};