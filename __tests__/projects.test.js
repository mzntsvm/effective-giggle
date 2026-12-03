const { app, request, registerAndLogin, createAdminAndLogin } = require('./helpers');

const createProject = (headers, title = 'Project') => request(app).post('/projects').set(headers).send({ title });

describe('Projects: CRUD, pagination, access control', () => {
  test('requires authentication', async () => {
    expect((await request(app).get('/projects')).status).toBe(401);
    expect((await request(app).post('/projects').send({ title: 'x' })).status).toBe(401);
  });

  test('full CRUD cycle for the owner', async () => {
    const { headers, user } = await registerAndLogin();

    const created = await createProject(headers, 'My project');
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ title: 'My project', ownerId: user.id });
    const id = created.body.data.id;

    expect((await request(app).get(`/projects/${id}`).set(headers)).body.data.title).toBe('My project');

    const updated = await request(app).put(`/projects/${id}`).set(headers).send({ title: 'Renamed', description: 'desc' });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({ title: 'Renamed', description: 'desc' });

    expect((await request(app).delete(`/projects/${id}`).set(headers)).status).toBe(204);
    expect((await request(app).get(`/projects/${id}`).set(headers)).status).toBe(404);
  });

  test('list supports pagination and search', async () => {
    const { headers } = await registerAndLogin();
    for (const title of ['Alpha 1', 'Alpha 2', 'Alpha 3', 'Beta 1', 'Beta 2']) await createProject(headers, title);

    const page2 = await request(app).get('/projects?limit=2&page=2&sortBy=title&order=asc').set(headers);
    expect(page2.status).toBe(200);
    expect(page2.body.data).toHaveLength(2);
    expect(page2.body.meta).toEqual({ page: 2, limit: 2, total: 5, totalPages: 3 });
    expect(page2.body.data.map((p) => p.title)).toEqual(['Alpha 3', 'Beta 1']);

    const search = await request(app).get('/projects?search=beta').set(headers);
    expect(search.body.meta.total).toBe(2);
  });

  test('validates body, query and id', async () => {
    const { headers } = await registerAndLogin();
    expect((await request(app).post('/projects').set(headers).send({ title: '' })).status).toBe(400);
    expect((await request(app).get('/projects?limit=1000').set(headers)).status).toBe(400);
    expect((await request(app).get('/projects/abc').set(headers)).status).toBe(400);
    expect((await request(app).get('/projects/999999').set(headers)).status).toBe(404);
  });

  test('a user cannot read, change or delete another user project (403)', async () => {
    const owner = await registerAndLogin('owner@example.com');
    const stranger = await registerAndLogin('stranger@example.com');
    const id = (await createProject(owner.headers)).body.data.id;

    expect((await request(app).get(`/projects/${id}`).set(stranger.headers)).status).toBe(403);
    expect((await request(app).put(`/projects/${id}`).set(stranger.headers).send({ title: 'Hack' })).status).toBe(403);
    expect((await request(app).delete(`/projects/${id}`).set(stranger.headers)).status).toBe(403);

    // чужие проекты не попадают и в список
    const list = await request(app).get('/projects').set(stranger.headers);
    expect(list.body.meta.total).toBe(0);
  });

  test('ADMIN can access projects of any user', async () => {
    const owner = await registerAndLogin('owner@example.com');
    const admin = await createAdminAndLogin();
    const id = (await createProject(owner.headers)).body.data.id;

    expect((await request(app).get(`/projects/${id}`).set(admin.headers)).status).toBe(200);
    expect((await request(app).get('/projects').set(admin.headers)).body.meta.total).toBe(1);
    expect((await request(app).delete(`/projects/${id}`).set(admin.headers)).status).toBe(204);
  });
});

describe('Users: role-based access', () => {
  test('USER gets 403 on the admin-only /users endpoints', async () => {
    const user = await registerAndLogin();
    expect((await request(app).get('/users').set(user.headers)).status).toBe(403);
    expect((await request(app).delete(`/users/${user.user.id}`).set(user.headers)).status).toBe(403);
  });

  test('ADMIN can list and delete users, but not delete themselves', async () => {
    const user = await registerAndLogin();
    const admin = await createAdminAndLogin();

    const list = await request(app).get('/users?role=USER').set(admin.headers);
    expect(list.status).toBe(200);
    expect(list.body.meta.total).toBe(1);
    expect(list.body.data[0].passwordHash).toBeUndefined();

    expect((await request(app).delete(`/users/${admin.user.id}`).set(admin.headers)).status).toBe(400);
    expect((await request(app).delete(`/users/${user.user.id}`).set(admin.headers)).status).toBe(204);
  });
});
