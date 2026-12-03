const { z } = require('zod');

const paginationQuery = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
};

const pageArgs = ({ page, limit }) => ({ skip: (page - 1) * limit, take: limit });
const buildMeta = ({ page, limit }, total) => ({ page, limit, total, totalPages: Math.ceil(total / limit) });

module.exports = { paginationQuery, pageArgs, buildMeta };
