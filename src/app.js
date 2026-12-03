const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const swaggerUi = require('swagger-ui-express');
const config = require('./config');
const swaggerSpec = require('./config/swagger');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { ok } = require('./utils/response');

const app = express();

app.use(helmet({ contentSecurityPolicy: false })); // CSP отключён, чтобы работал Swagger UI
app.use(cors({ origin: config.corsOrigin }));
app.use(express.json({ limit: '100kb' }));

app.get('/health', (req, res) => ok(res, { status: 'ok' }));
app.get('/api/docs.json', (req, res) => res.json(swaggerSpec));
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use('/auth', require('./routes/auth'));
app.use('/users', require('./routes/users'));
app.use('/projects', require('./routes/projects'));
app.use('/', require('./routes/tasks'));

app.use(notFound);
app.use(errorHandler); // последним: ловит все ошибки, включая из async-обработчиков

module.exports = app;
