const { app, request, registerAndLogin } = require('./helpers');

async function setup() {
  const owner = await registerAndLogin('owner@example.com');
  const project = (await request(app).post('/projects').set(owner.headers).send({ title: 'P' })).body.data;
  return { owner, project };
}

describe('Tasks', () => {
  test('full CRUD cycle with defaults', async () => {
    const { owner, project } = await setup();

    const created = await request(app).post(`/projects/${project.id}/tasks`).set(owner.headers).send({ title: 'Write tests' });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ status: 'TODO', priority: 'MEDIUM', projectId: project.id });
    const id = created.body.data.id;

    const updated = await request(app).put(`/tasks/${id}`).set(owner.headers).send({ title: 'Write tests', status: 'DONE' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.status).toBe('DONE');

    expect((await request(app).get(`/tasks/${id}`).set(owner.headers)).status).toBe(200);
    expect((await request(app).delete(`/tasks/${id}`).set(owner.headers)).status).toBe(204);
    expect((await request(app).get(`/tasks/${id}`).set(owner.headers)).status).toBe(404);
  });

  test('list filters by status and priority and paginates', async () => {
    const { owner, project } = await setup();
    const add = (body) => request(app).post(`/projects/${project.id}/tasks`).set(owner.headers).send(body);
    await add({ title: 'a', status: 'DONE', priority: 'HIGH' });
    await add({ title: 'b', status: 'DONE', priority: 'LOW' });
    await add({ title: 'c', status: 'TODO', priority: 'HIGH' });

    const done = await request(app).get(`/projects/${project.id}/tasks?status=DONE`).set(owner.headers);
    expect(done.body.meta.total).toBe(2);
    const both = await request(app).get(`/projects/${project.id}/tasks?status=DONE&priority=HIGH`).set(owner.headers);
    expect(both.body.data).toHaveLength(1);
    const paged = await request(app).get(`/projects/${project.id}/tasks?limit=1&page=3`).set(owner.headers);
    expect(paged.body.data).toHaveLength(1);
    expect(paged.body.meta.totalPages).toBe(3);
  });

  test('rejects invalid task data and invalid filters', async () => {
    const { owner, project } = await setup();
    const url = `/projects/${project.id}/tasks`;
    expect((await request(app).post(url).set(owner.headers).send({ title: 'x', status: 'WRONG' })).status).toBe(400);
    expect((await request(app).get(`${url}?status=WRONG`).set(owner.headers)).status).toBe(400);
  });

  test('another user cannot touch tasks of a foreign project (403)', async () => {
    const { owner, project } = await setup();
    const stranger = await registerAndLogin('stranger@example.com');
    const task = (await request(app).post(`/projects/${project.id}/tasks`).set(owner.headers).send({ title: 't' })).body.data;

    expect((await request(app).post(`/projects/${project.id}/tasks`).set(stranger.headers).send({ title: 'x' })).status).toBe(403);
    expect((await request(app).get(`/projects/${project.id}/tasks`).set(stranger.headers)).status).toBe(403);
    expect((await request(app).get(`/tasks/${task.id}`).set(stranger.headers)).status).toBe(403);
    expect((await request(app).put(`/tasks/${task.id}`).set(stranger.headers).send({ title: 'x' })).status).toBe(403);
    expect((await request(app).delete(`/tasks/${task.id}`).set(stranger.headers)).status).toBe(403);
  });

  test('deleting a project cascades to its tasks', async () => {
    const { owner, project } = await setup();
    const task = (await request(app).post(`/projects/${project.id}/tasks`).set(owner.headers).send({ title: 't' })).body.data;
    await request(app).delete(`/projects/${project.id}`).set(owner.headers);
    expect((await request(app).get(`/tasks/${task.id}`).set(owner.headers)).status).toBe(404);
  });
});
