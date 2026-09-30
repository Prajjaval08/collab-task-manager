import { Request, Response } from "express";
import {
  createUser,
  getUserById,
  getUsers,
} from "./user.service.js";

export const createUserController = async (
  req: Request,
  res: Response,
) => {
  const { email, name } = req.body;

  if (!email) {
    return res.status(400).json({
      success: false,
      message: "Email is required",
    });
  }

  const user = await createUser({
    email,
    name,
  });

  return res.status(201).json({
    success: true,
    message: "User created successfully",
    data: user,
  });
};

export const getUsersController = async (
  _req: Request,
  res: Response,
) => {
  const users = await getUsers();

  return res.status(200).json({
    success: true,
    data: users,
  });
};

export const getUserByIdController = async (
  req: Request,
  res: Response,
) => {
  const id = req.params.id;

  if (typeof id !== "string") {
    return res.status(400).json({
      success: false,
      message: "Invalid user ID",
    });
  }

  const user = await getUserById(id);

  if (!user) {
    return res.status(404).json({
      success: false,
      message: "User not found",
    });
  }

  return res.status(200).json({
    success: true,
    data: user,
  });
};