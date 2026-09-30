import prisma from "../../config/prisma.js";

interface CreateTaskInput {
  title: string;
  description?: string;
  projectId: string;
}

interface UpdateTaskInput {
  title?: string;
  description?: string | null;
  status?: "TODO" | "IN_PROGRESS" | "DONE";
  priority?: "LOW" | "MEDIUM" | "HIGH";
}

export const createTask = async ({
  title,
  description,
  projectId,
}: CreateTaskInput) => {
  return prisma.task.create({
    data: {
      title,
      description: description ?? null,
      projectId,
    },
  });
};

export const getTasksByProject = async (projectId: string) => {
  return prisma.task.findMany({
    where: {
      projectId,
    },
    orderBy: {
      createdAt: "desc",
    },
  });
};

export const getTaskById = async (
  taskId: string,
  projectId: string,
) => {
  return prisma.task.findFirst({
    where: {
      id: taskId,
      projectId,
    },
  });
};

export const updateTask = async (
  taskId: string,
  projectId: string,
  data: UpdateTaskInput,
) => {
  const result = await prisma.task.updateMany({
    where: {
      id: taskId,
      projectId,
    },
    data,
  });

  return result;
};

export const deleteTask = async (
  taskId: string,
  projectId: string,
) => {
  return prisma.task.deleteMany({
    where: {
      id: taskId,
      projectId,
    },
  });
};