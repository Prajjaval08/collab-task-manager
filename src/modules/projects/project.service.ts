import prisma from "../../config/prisma.js";

interface CreateProjectInput {
  name: string;
  description?: string;
  ownerId: string;
}

export const createProject = async ({
  name,
  description,
  ownerId,
}: CreateProjectInput) => {
  return prisma.project.create({
    data: {
      name,
      description: description ?? null,
      ownerId,
    },
  });
};

export const getProjectsByOwner = async (ownerId: string) => {
  return prisma.project.findMany({
    where: {
      ownerId,
    },
    orderBy: {
      createdAt: "desc",
    },
  });
};

export const getProjectById = async (
  projectId: string,
  ownerId: string,
) => {
  return prisma.project.findFirst({
    where: {
      id: projectId,
      ownerId,
    },
  });
};