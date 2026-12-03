const express = require('express');
const { z } = require('zod');
const { prisma } = require('../db');
const authenticate = require('../middleware/auth');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const { getProjectOrFail, getTaskOrFail } = require('../utils/ownership');
const { paginationQuery, pageArgs, buildMeta } = require('../utils/pagination');
const { ok, created, noContent } = require('../utils/response');

const router = express.Router();
router.use(authenticate);

const id = z.coerce.number().int().positive();
const taskBody = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(2000).nullable().optional(),
  status: z.enum(['TODO', 'IN_PROGRESS', 'DONE']).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
});
const listQuery = z.object({
  ...paginationQuery,
  status: z.enum(['TODO', 'IN_PROGRESS', 'DONE']).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
  search: z.string().trim().min(1).optional(),
});

router.get('/projects/:projectId/tasks',
  validate({ params: z.object({ projectId: id }), query: listQuery }),
  asyncHandler(async (req, res) => {
    await getProjectOrFail(req.params.projectId, req.user);
    const { status, priority, search } = req.query;
    const where = {
      projectId: req.params.projectId,
      ...(status ? { status } : {}),
      ...(priority ? { priority } : {}),
      ...(search ? { title: { contains: search, mode: 'insensitive' } } : {}),
    };
    const [total, items] = await prisma.$transaction([
      prisma.task.count({ where }),
      prisma.task.findMany({ where, orderBy: { id: 'asc' }, ...pageArgs(req.query) }),
    ]);
    ok(res, items, buildMeta(req.query, total));
  }));

router.post('/projects/:projectId/tasks',
  validate({ params: z.object({ projectId: id }), body: taskBody }),
  asyncHandler(async (req, res) => {
    await getProjectOrFail(req.params.projectId, req.user);
    created(res, await prisma.task.create({ data: { ...req.body, projectId: req.params.projectId } }));
  }));

router.get('/tasks/:id', validate({ params: z.object({ id }) }), asyncHandler(async (req, res) => {
  ok(res, await getTaskOrFail(req.params.id, req.user));
}));

router.put('/tasks/:id', validate({ params: z.object({ id }), body: taskBody }), asyncHandler(async (req, res) => {
  await getTaskOrFail(req.params.id, req.user);
  ok(res, await prisma.task.update({ where: { id: req.params.id }, data: req.body }));
}));

router.delete('/tasks/:id', validate({ params: z.object({ id }) }), asyncHandler(async (req, res) => {
  await getTaskOrFail(req.params.id, req.user);
  await prisma.task.delete({ where: { id: req.params.id } });
  noContent(res);
}));

module.exports = router;
