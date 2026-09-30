import { Request, Response } from "express";

import { AuthenticatedRequest } from "../../middleware/auth.middleware.js";

import { loginUser, registerUser } from "./auth.service.js";

export const registerController = async (
  req: Request,
  res: Response,
) => {
  const { email, password, name } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      success: false,
      message: "Email and password are required",
    });
  }

  const user = await registerUser({
    email,
    password,
    name,
  });

  return res.status(201).json({
    success: true,
    message: "User registered successfully",
    data: user,
  });
};

export const loginController = async (
  req: Request,
  res: Response,
) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      success: false,
      message: "Email and password are required",
    });
  }

  const result = await loginUser({
    email,
    password,
  });

  return res.status(200).json({
    success: true,
    message: "Login successful",
    data: result,
  });
};

export const meController = async (
  req: AuthenticatedRequest,
  res: Response,
) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
  }

  return res.status(200).json({
    success: true,
    data: {
      id: req.user.id,
      email: req.user.email,
    },
  });
};