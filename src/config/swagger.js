const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema) => ({ 'application/json': { schema } });
const dateTime = { type: 'string', format: 'date-time' };
const success = { type: 'boolean', example: true };

const errorNames = { 400: 'BadRequest', 401: 'Unauthorized', 403: 'Forbidden', 404: 'NotFound', 409: 'Conflict' };
const errors = (...codes) => Object.fromEntries(codes.map((c) => [String(c), { $ref: `#/components/responses/${errorNames[c]}` }]));

const data = (description, schema) => ({
  description,
  content: json({ type: 'object', properties: { success, data: schema } }),
});
const list = (description, item) => ({
  description,
  content: json({
    type: 'object',
    properties: { success, data: { type: 'array', items: ref(item) }, meta: ref('Pagination') },
  }),
});
const body = (schema) => ({ required: true, content: json(ref(schema)) });
const idParam = (name = 'id', description = 'Resource id') => ({
  name, in: 'path', required: true, description, schema: { type: 'integer', minimum: 1 },
});
const query = (name, schema, description) => ({ name, in: 'query', required: false, description, schema });
const pageParams = [
  query('page', { type: 'integer', minimum: 1, default: 1 }, 'Page number'),
  query('limit', { type: 'integer', minimum: 1, maximum: 100, default: 10 }, 'Items per page (max 100)'),
];
const secured = { security: [{ bearerAuth: [] }] };
const noContent = { description: 'Deleted, no content' };

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'Task Tracker API',
    version: '1.0.0',
    description:
      'REST API трекера задач. Успешный ответ: `{ success: true, data, meta? }`, ошибка: `{ success: false, error: { code, message, details? } }`.',
  },
  servers: [{ url: '/' }],
  tags: [
    { name: 'Auth', description: 'Регистрация, вход, токены' },
    { name: 'Users', description: 'Управление пользователями (ADMIN)' },
    { name: 'Projects', description: 'Проекты' },
    { name: 'Tasks', description: 'Задачи проектов' },
    { name: 'System' },
  ],
  paths: {
    '/health': {
      get: { tags: ['System'], summary: 'Проверка работоспособности', responses: { 200: data('OK', { type: 'object', properties: { status: { type: 'string', example: 'ok' } } }) } },
    },
    '/auth/register': {
      post: {
        tags: ['Auth'], summary: 'Регистрация (роль USER)',
        requestBody: body('RegisterInput'),
        responses: { 201: data('Пользователь создан', ref('User')), ...errors(400, 409) },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'], summary: 'Вход: выдаёт access и refresh токены',
        requestBody: body('LoginInput'),
        responses: { 200: data('Успешный вход', ref('AuthResult')), ...errors(400, 401) },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Auth'], summary: 'Обмен refresh-токена на новую пару (ротация)',
        requestBody: body('RefreshInput'),
        responses: { 200: data('Новая пара токенов', ref('TokenPair')), ...errors(400, 401) },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Auth'], summary: 'Выход: отзывает refresh-токен',
        requestBody: body('RefreshInput'),
        responses: { 200: data('Токен отозван', { type: 'object', properties: { message: { type: 'string', example: 'Logged out' } } }), ...errors(400) },
      },
    },
    '/auth/me': {
      get: { tags: ['Auth'], summary: 'Текущий пользователь', ...secured, responses: { 200: data('Профиль', ref('User')), ...errors(401) } },
    },
    '/users': {
      get: {
        tags: ['Users'], summary: 'Список пользователей (ADMIN)', ...secured,
        parameters: [
          ...pageParams,
          query('search', { type: 'string' }, 'Поиск по email или имени'),
          query('role', { type: 'string', enum: ['USER', 'ADMIN'] }, 'Фильтр по роли'),
        ],
        responses: { 200: list('Список пользователей', 'User'), ...errors(400, 401, 403) },
      },
    },
    '/users/{id}': {
      delete: {
        tags: ['Users'], summary: 'Удалить пользователя (ADMIN)', ...secured,
        parameters: [idParam('id', 'Id пользователя')],
        responses: { 204: noContent, ...errors(400, 401, 403, 404) },
      },
    },
    '/projects': {
      get: {
        tags: ['Projects'], summary: 'Список проектов (свои; ADMIN видит все)', ...secured,
        parameters: [
          ...pageParams,
          query('search', { type: 'string' }, 'Поиск по названию'),
          query('sortBy', { type: 'string', enum: ['createdAt', 'title'], default: 'createdAt' }, 'Поле сортировки'),
          query('order', { type: 'string', enum: ['asc', 'desc'], default: 'desc' }, 'Направление сортировки'),
          query('ownerId', { type: 'integer' }, 'Фильтр по владельцу (только ADMIN)'),
        ],
        responses: { 200: list('Список проектов', 'Project'), ...errors(400, 401) },
      },
      post: {
        tags: ['Projects'], summary: 'Создать проект', ...secured,
        requestBody: body('ProjectInput'),
        responses: { 201: data('Проект создан', ref('Project')), ...errors(400, 401) },
      },
    },
    '/projects/{id}': {
      get: {
        tags: ['Projects'], summary: 'Получить проект (владелец или ADMIN)', ...secured,
        parameters: [idParam('id', 'Id проекта')],
        responses: { 200: data('Проект', ref('Project')), ...errors(400, 401, 403, 404) },
      },
      put: {
        tags: ['Projects'], summary: 'Обновить проект (владелец или ADMIN)', ...secured,
        parameters: [idParam('id', 'Id проекта')],
        requestBody: body('ProjectInput'),
        responses: { 200: data('Проект обновлён', ref('Project')), ...errors(400, 401, 403, 404) },
      },
      delete: {
        tags: ['Projects'], summary: 'Удалить проект вместе с задачами (владелец или ADMIN)', ...secured,
        parameters: [idParam('id', 'Id проекта')],
        responses: { 204: noContent, ...errors(400, 401, 403, 404) },
      },
    },
    '/projects/{projectId}/tasks': {
      get: {
        tags: ['Tasks'], summary: 'Список задач проекта', ...secured,
        parameters: [
          idParam('projectId', 'Id проекта'),
          ...pageParams,
          query('status', { type: 'string', enum: ['TODO', 'IN_PROGRESS', 'DONE'] }, 'Фильтр по статусу'),
          query('priority', { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH'] }, 'Фильтр по приоритету'),
          query('search', { type: 'string' }, 'Поиск по названию'),
        ],
        responses: { 200: list('Список задач', 'Task'), ...errors(400, 401, 403, 404) },
      },
      post: {
        tags: ['Tasks'], summary: 'Создать задачу в проекте', ...secured,
        parameters: [idParam('projectId', 'Id проекта')],
        requestBody: body('TaskInput'),
        responses: { 201: data('Задача создана', ref('Task')), ...errors(400, 401, 403, 404) },
      },
    },
    '/tasks/{id}': {
      get: {
        tags: ['Tasks'], summary: 'Получить задачу', ...secured,
        parameters: [idParam('id', 'Id задачи')],
        responses: { 200: data('Задача', ref('Task')), ...errors(400, 401, 403, 404) },
      },
      put: {
        tags: ['Tasks'], summary: 'Обновить задачу', ...secured,
        parameters: [idParam('id', 'Id задачи')],
        requestBody: body('TaskInput'),
        responses: { 200: data('Задача обновлена', ref('Task')), ...errors(400, 401, 403, 404) },
      },
      delete: {
        tags: ['Tasks'], summary: 'Удалить задачу', ...secured,
        parameters: [idParam('id', 'Id задачи')],
        responses: { 204: noContent, ...errors(400, 401, 403, 404) },
      },
    },
  },
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    responses: {
      BadRequest: { description: 'Ошибка валидации', content: json(ref('Error')) },
      Unauthorized: { description: 'Нет или недействителен токен', content: json(ref('Error')) },
      Forbidden: { description: 'Недостаточно прав', content: json(ref('Error')) },
      NotFound: { description: 'Ресурс не найден', content: json(ref('Error')) },
      Conflict: { description: 'Конфликт (например, email занят)', content: json(ref('Error')) },
    },
    schemas: {
      User: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          email: { type: 'string', format: 'email', example: 'user@example.com' },
          name: { type: 'string', example: 'Иван' },
          role: { type: 'string', enum: ['USER', 'ADMIN'] },
          createdAt: dateTime,
        },
      },
      Project: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          title: { type: 'string', example: 'Сайт компании' },
          description: { type: 'string', nullable: true },
          ownerId: { type: 'integer', example: 1 },
          createdAt: dateTime,
          updatedAt: dateTime,
        },
      },
      Task: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          title: { type: 'string', example: 'Сверстать главную' },
          description: { type: 'string', nullable: true },
          status: { type: 'string', enum: ['TODO', 'IN_PROGRESS', 'DONE'] },
          priority: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH'] },
          projectId: { type: 'integer', example: 1 },
          createdAt: dateTime,
          updatedAt: dateTime,
        },
      },
      RegisterInput: {
        type: 'object', required: ['email', 'name', 'password'],
        properties: {
          email: { type: 'string', format: 'email', example: 'user@example.com' },
          name: { type: 'string', minLength: 1, maxLength: 100, example: 'Иван' },
          password: { type: 'string', minLength: 8, maxLength: 72, example: 'Password123' },
        },
      },
      LoginInput: {
        type: 'object', required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email', example: 'user@example.com' },
          password: { type: 'string', example: 'Password123' },
        },
      },
      RefreshInput: {
        type: 'object', required: ['refreshToken'],
        properties: { refreshToken: { type: 'string' } },
      },
      TokenPair: {
        type: 'object',
        properties: {
          accessToken: { type: 'string' },
          refreshToken: { type: 'string' },
          tokenType: { type: 'string', example: 'Bearer' },
          expiresIn: { type: 'integer', description: 'Время жизни access-токена, секунды', example: 900 },
        },
      },
      AuthResult: {
        allOf: [ref('TokenPair'), { type: 'object', properties: { user: ref('User') } }],
      },
      ProjectInput: {
        type: 'object', required: ['title'],
        properties: {
          title: { type: 'string', minLength: 1, maxLength: 200, example: 'Сайт компании' },
          description: { type: 'string', maxLength: 2000, nullable: true },
        },
      },
      TaskInput: {
        type: 'object', required: ['title'],
        properties: {
          title: { type: 'string', minLength: 1, maxLength: 200, example: 'Сверстать главную' },
          description: { type: 'string', maxLength: 2000, nullable: true },
          status: { type: 'string', enum: ['TODO', 'IN_PROGRESS', 'DONE'], default: 'TODO' },
          priority: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH'], default: 'MEDIUM' },
        },
      },
      Pagination: {
        type: 'object',
        properties: {
          page: { type: 'integer', example: 1 },
          limit: { type: 'integer', example: 10 },
          total: { type: 'integer', example: 42 },
          totalPages: { type: 'integer', example: 5 },
        },
      },
      Error: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', example: 'VALIDATION_ERROR' },
              message: { type: 'string', example: 'Validation failed' },
              details: { type: 'array', items: { type: 'object', properties: { path: { type: 'string' }, message: { type: 'string' } } } },
            },
          },
        },
      },
    },
  },
};
