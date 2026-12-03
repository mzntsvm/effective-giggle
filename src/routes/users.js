const express = require('express');
const { z } = require('zod');
const { prisma, publicUserSelect } = require('../db');
const authenticate = require('../middleware/auth');
const requireRole = require('../middleware/rbac');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const { AppError } = require('../utils/errors');
const { paginationQuery, pageArgs, buildMeta } = require('../utils/pagination');
const { ok, noContent } = require('../utils/response');

const router = express.Router();
router.use(authenticate, requireRole('ADMIN')); // весь модуль — только для ADMIN

const listQuery = z.object({
  ...paginationQuery,
  search: z.string().trim().min(1).optional(),
  role: z.enum(['USER', 'ADMIN']).optional(),
});
const idParams = z.object({ id: z.coerce.number().int().positive() });

router.get('/', validate({ query: listQuery }), asyncHandler(async (req, res) => {
  const { search, role } = req.query;
  const where = {
    ...(role ? { role } : {}),
    ...(search ? { OR: [{ email: { contains: search, mode: 'insensitive' } }, { name: { contains: search, mode: 'insensitive' } }] } : {}),
  };
  const [total, items] = await prisma.$transaction([
    prisma.user.count({ where }),
    prisma.user.findMany({ where, select: publicUserSelect, orderBy: { id: 'asc' }, ...pageArgs(req.query) }),
  ]);
  ok(res, items, buildMeta(req.query, total));
}));

router.delete('/:id', validate({ params: idParams }), asyncHandler(async (req, res) => {
  if (req.params.id === req.user.id) throw new AppError(400, 'BAD_REQUEST', 'You cannot delete yourself');
  if (!(await prisma.user.findUnique({ where: { id: req.params.id } }))) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }
  await prisma.user.delete({ where: { id: req.params.id } });
  noContent(res);
}));

module.exports = router;
