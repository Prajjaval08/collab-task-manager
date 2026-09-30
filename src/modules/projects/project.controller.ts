import { Response } from "express";

import { AuthenticatedRequest } from "../../middleware/auth.middleware.js";

import {
  createProject,
  getProjectById,
  getProjectsByOwner,
} from "./project.service.js";

export const createProjectController = async (
  req: AuthenticatedRequest,
  res: Response,
) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
  }

  const { name, description } = req.body;

  if (!name) {
    return res.status(400).json({
      success: false,
      message: "Project name is required",
    });
  }

  const project = await createProject({
    name,
    description,
    ownerId: req.user.id,
  });

  return res.status(201).json({
    success: true,
    message: "Project created successfully",
    data: project,
  });
};

export const getProjectsController = async (
  req: AuthenticatedRequest,
  res: Response,
) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
  }

  const projects = await getProjectsByOwner(req.user.id);

  return res.status(200).json({
    success: true,
    data: projects,
  });
};

export const getProjectByIdController = async (
  req: AuthenticatedRequest,
  res: Response,
) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
  }

  const { id } = req.params;

  if (!id || Array.isArray(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid project ID",
    });
  }

  const project = await getProjectById(id, req.user.id);

  if (!project) {
    return res.status(404).json({
      success: false,
      message: "Project not found",
    });
  }

  return res.status(200).json({
    success: true,
    data: project,
  });
};