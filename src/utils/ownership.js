const { prisma } = require('../db');
const { AppError } = require('./errors');

function assertOwnerOrAdmin(ownerId, user) {
  if (user.role !== 'ADMIN' && ownerId !== user.id) {
    throw new AppError(403, 'FORBIDDEN', 'You do not own this resource');
  }
}

async function getProjectOrFail(id, user) {
  const project = await prisma.project.findUnique({ where: { id } });
  if (!project) throw new AppError(404, 'NOT_FOUND', 'Project not found');
  assertOwnerOrAdmin(project.ownerId, user);
  return project;
}

async function getTaskOrFail(id, user) {
  const found = await prisma.task.findUnique({ where: { id }, include: { project: { select: { ownerId: true } } } });
  if (!found) throw new AppError(404, 'NOT_FOUND', 'Task not found');
  assertOwnerOrAdmin(found.project.ownerId, user);
  const { project, ...task } = found;
  return task;
}

module.exports = { assertOwnerOrAdmin, getProjectOrFail, getTaskOrFail };
