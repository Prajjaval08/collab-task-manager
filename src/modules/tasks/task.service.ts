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

interface GetTasksOptions {
  status?: "TODO" | "IN_PROGRESS" | "DONE";
  priority?: "LOW" | "MEDIUM" | "HIGH";
  page: number;
  limit: number;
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

export const getTasksByProject = async (
  projectId: string,
  options: GetTasksOptions,
) => {
  const { status, priority, page, limit } = options;

  const where = {
    projectId,
    ...(status ? { status } : {}),
    ...(priority ? { priority } : {}),
  };

  const skip = (page - 1) * limit;

  const [tasks, total] = await Promise.all([
    prisma.task.findMany({
      where,
      orderBy: {
        createdAt: "desc",
      },
      skip,
      take: limit,
    }),

    prisma.task.count({
      where,
    }),
  ]);

  return {
    tasks,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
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
  const task = await prisma.task.findFirst({
    where: {
      id: taskId,
      projectId,
    },
  });

  if (!task) {
    return null;
  }

  return prisma.task.update({
    where: {
      id: taskId,
    },
    data,
  });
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