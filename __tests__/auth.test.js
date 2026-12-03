const { app, request, PASSWORD, registerAndLogin } = require('./helpers');

describe('Auth', () => {
  test('registration creates a USER without exposing the password hash', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ email: 'New@Example.com', name: 'New', password: PASSWORD, role: 'ADMIN' });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({ email: 'new@example.com', role: 'USER' }); // role из тела игнорируется
    expect(res.body.data.passwordHash).toBeUndefined();
  });

  test('registration rejects invalid input with 400 and details', async () => {
    const res = await request(app).post('/auth/register').send({ email: 'not-an-email', name: '', password: '123' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.length).toBeGreaterThanOrEqual(3);
  });

  test('registration with an existing email returns 409', async () => {
    const body = { email: 'dup@example.com', name: 'Dup', password: PASSWORD };
    await request(app).post('/auth/register').send(body);
    const res = await request(app).post('/auth/register').send(body);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  test('login returns access and refresh tokens', async () => {
    const { accessToken, refreshToken } = await registerAndLogin('login@example.com');
    expect(accessToken).toEqual(expect.any(String));
    expect(refreshToken).toEqual(expect.any(String));
  });

  test('login with a wrong password returns 401', async () => {
    await registerAndLogin('wrong@example.com');
    const res = await request(app).post('/auth/login').send({ email: 'wrong@example.com', password: 'Wrong-pass1' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  test('protected route requires a valid access token', async () => {
    expect((await request(app).get('/auth/me')).status).toBe(401);
    expect((await request(app).get('/auth/me').set('Authorization', 'Bearer garbage')).status).toBe(401);
    const { headers } = await registerAndLogin();
    const res = await request(app).get('/auth/me').set(headers);
    expect(res.status).toBe(200);
    expect(res.body.data.email).toMatch(/@example.com$/);
  });

  test('refresh token cannot be used as an access token', async () => {
    const { refreshToken } = await registerAndLogin();
    const res = await request(app).get('/auth/me').set('Authorization', `Bearer ${refreshToken}`);
    expect(res.status).toBe(401);
  });

  test('refresh rotates tokens and rejects reuse of the old refresh token', async () => {
    const { refreshToken } = await registerAndLogin();
    const first = await request(app).post('/auth/refresh').send({ refreshToken });
    expect(first.status).toBe(200);
    expect(first.body.data.refreshToken).not.toBe(refreshToken);

    const reuse = await request(app).post('/auth/refresh').send({ refreshToken });
    expect(reuse.status).toBe(401);
  });

  test('logout revokes the refresh token', async () => {
    const { refreshToken } = await registerAndLogin();
    expect((await request(app).post('/auth/logout').send({ refreshToken })).status).toBe(200);
    expect((await request(app).post('/auth/refresh').send({ refreshToken })).status).toBe(401);
  });
});
