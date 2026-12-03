// Единый формат успешных ответов: { success: true, data, meta? }
exports.ok = (res, data, meta) => res.status(200).json({ success: true, data, ...(meta ? { meta } : {}) });
exports.created = (res, data) => res.status(201).json({ success: true, data });
exports.noContent = (res) => res.status(204).send();
