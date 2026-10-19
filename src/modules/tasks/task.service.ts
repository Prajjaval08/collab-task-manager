import prisma from "../../config/prisma.js";
import redisClient from "../../config/redis.js";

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

/*
 * Creates a unique Redis key for each
 * project + filter + pagination combination.
 */
const getTasksCacheKey = (
  projectId: string,
  options: GetTasksOptions,
) => {
  const status = options.status ?? "ALL";
  const priority = options.priority ?? "ALL";

  return `tasks:project:${projectId}:page:${options.page}:limit:${options.limit}:status:${status}:priority:${priority}`;
};

/*
 * Invalidates all cached task queries for a project.
 *
 * We use SCAN instead of KEYS because SCAN is safer
 * for production Redis usage.
 *
 * Best-effort: invalidation failures are logged and do not
 * fail the PostgreSQL mutation that already succeeded.
 */
const invalidateProjectTaskCache = async (
  projectId: string,
) => {
  try {
    const pattern = `tasks:project:${projectId}:*`;

    let cursor = "0";

    do {
      const result = await redisClient.scan(cursor, {
        MATCH: pattern,
        COUNT: 100,
      });

      cursor = result.cursor;

      if (result.keys.length > 0) {
        await redisClient.del(result.keys);
      }
    } while (cursor !== "0");
  } catch (error) {
    console.error(
      "Redis cache invalidation failed:",
      error,
    );
  }
};
export const createTask = async ({
  title,
  description,
  projectId,
}: CreateTaskInput) => {
  const task = await prisma.task.create({
    data: {
      title,
      description: description ?? null,
      projectId,
    },
  });

  // Task list cache is now stale.
  await invalidateProjectTaskCache(projectId);

  return task;
};

export const getTasksByProject = async (
  projectId: string,
  options: GetTasksOptions,
) => {
  const cacheKey = getTasksCacheKey(
    projectId,
    options,
  );

  /*
   * 1. Try Redis first.
   *
   * Best-effort: if Redis is unavailable we log the failure
   * and fall through to PostgreSQL instead of failing
   * the request.
   */
  try {
    const cached = await redisClient.get(cacheKey);

    if (cached) {
      console.log(`Redis cache HIT: ${cacheKey}`);

      return JSON.parse(cached) as {
        tasks: Awaited<
          ReturnType<typeof prisma.task.findMany>
        >;
        total: number;
        page: number;
        limit: number;
        totalPages: number;
      };
    }

    console.log(`Redis cache MISS: ${cacheKey}`);
  } catch (error) {
    console.error("Redis cache read failed:", error);
  }

  const {
    status,
    priority,
    page,
    limit,
  } = options;

  const where = {
    projectId,
    ...(status !== undefined && { status }),
    ...(priority !== undefined && { priority }),
  };

  const skip = (page - 1) * limit;

  /*
   * 2. Query PostgreSQL
   */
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

  const result = {
    tasks,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };

  /*
   * 3. Store result in Redis
   *
   * Cache for 60 seconds.
   *
   * Best-effort: a cache write failure must not fail
   * a request that already has correct data.
   */
  try {
    await redisClient.set(cacheKey, JSON.stringify(result), {
      EX: 60,
    });
  } catch (error) {
    console.error("Redis cache write failed:", error);
  }

  return result;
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
  const task = await prisma.task.update({
    where: {
      id: taskId,
    },
    data,
  });

  /*
   * The task changed, so cached task lists
   * for this project must be removed.
   */
  await invalidateProjectTaskCache(projectId);

  return task;
};

export const deleteTask = async (
  taskId: string,
  projectId: string,
) => {
  const result = await prisma.task.deleteMany({
    where: {
      id: taskId,
      projectId,
    },
  });

  /*
   * The task list changed.
   */
  await invalidateProjectTaskCache(projectId);

  return result;
};