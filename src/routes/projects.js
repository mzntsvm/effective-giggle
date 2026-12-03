const express = require('express');
const { z } = require('zod');
const { prisma } = require('../db');
const authenticate = require('../middleware/auth');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const { getProjectOrFail } = require('../utils/ownership');
const { paginationQuery, pageArgs, buildMeta } = require('../utils/pagination');
const { ok, created, noContent } = require('../utils/response');

const router = express.Router();
router.use(authenticate);

const idParams = z.object({ id: z.coerce.number().int().positive() });
const projectBody = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(2000).nullable().optional(),
});
const listQuery = z.object({
  ...paginationQuery,
  search: z.string().trim().min(1).optional(),
  sortBy: z.enum(['createdAt', 'title']).default('createdAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
  ownerId: z.coerce.number().int().positive().optional(),
});

router.get('/', validate({ query: listQuery }), asyncHandler(async (req, res) => {
  const { search, sortBy, order, ownerId } = req.query;
  const isAdmin = req.user.role === 'ADMIN';
  const where = {
    // обычный пользователь видит только свои проекты, ADMIN — все
    ...(isAdmin ? (ownerId ? { ownerId } : {}) : { ownerId: req.user.id }),
    ...(search ? { title: { contains: search, mode: 'insensitive' } } : {}),
  };
  const [total, items] = await prisma.$transaction([
    prisma.project.count({ where }),
    prisma.project.findMany({ where, orderBy: { [sortBy]: order }, ...pageArgs(req.query) }),
  ]);
  ok(res, items, buildMeta(req.query, total));
}));

router.post('/', validate({ body: projectBody }), asyncHandler(async (req, res) => {
  const project = await prisma.project.create({ data: { ...req.body, ownerId: req.user.id } });
  created(res, project);
}));

router.get('/:id', validate({ params: idParams }), asyncHandler(async (req, res) => {
  ok(res, await getProjectOrFail(req.params.id, req.user));
}));

router.put('/:id', validate({ params: idParams, body: projectBody }), asyncHandler(async (req, res) => {
  await getProjectOrFail(req.params.id, req.user);
  ok(res, await prisma.project.update({ where: { id: req.params.id }, data: req.body }));
}));

router.delete('/:id', validate({ params: idParams }), asyncHandler(async (req, res) => {
  await getProjectOrFail(req.params.id, req.user);
  await prisma.project.delete({ where: { id: req.params.id } });
  noContent(res);
}));

module.exports = router;
