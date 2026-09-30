import prisma from "../../config/prisma.js";
import { CreateUserInput } from "./user.types.js";

export const createUser = async (data: CreateUserInput) => {
  const user = await prisma.user.create({
    data: {
      email: data.email,
      ...(data.name !== undefined && {
        name: data.name,
      }),
    },
  });

  return user;
};

export const getUsers = async () => {
  const users = await prisma.user.findMany({
    orderBy: {
      createdAt: "desc",
    },
    select: {
      id: true,
      email: true,
      name: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return users;
};

export const getUserById = async (id: string) => {
  const user = await prisma.user.findUnique({
    where: {
      id,
    },
    select: {
      id: true,
      email: true,
      name: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return user;
};