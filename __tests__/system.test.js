const { app, request } = require('./helpers');

describe('System: error handler, health and Swagger', () => {
  test('health endpoint', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: { status: 'ok' } });
  });

  test('unknown route returns a unified 404 error', async () => {
    const res = await request(app).get('/no/such/route');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ success: false, error: { code: 'NOT_FOUND' } });
  });

  test('malformed JSON is caught by the error handler as 400', async () => {
    const res = await request(app).post('/auth/login').set('Content-Type', 'application/json').send('{"email": ');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  test('Swagger UI and OpenAPI schemas are available', async () => {
    expect((await request(app).get('/api/docs/')).status).toBe(200);
    const spec = (await request(app).get('/api/docs.json')).body;
    expect(Object.keys(spec.components.schemas)).toEqual(
      expect.arrayContaining(['User', 'Project', 'Task', 'RegisterInput', 'LoginInput', 'Error', 'Pagination']),
    );
    expect(Object.keys(spec.paths)).toEqual(expect.arrayContaining(['/auth/login', '/projects/{id}', '/tasks/{id}']));
  });
});
