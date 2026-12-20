// Integration tests: real Express app + in-memory MongoDB (downloaded on first run).
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'test-secret';
const app = require('../src/app');

jest.setTimeout(120000);
let mongod;
beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
});
afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

const signup = async (name) =>
  (await request(app).post('/api/auth/register').send({ name, email: `${name}@test.com`, password: 'secret1' })).body;
const authed = (token) => ({ Authorization: `Bearer ${token}` });

describe('auth', () => {
  test('rejects duplicate emails with 409', async () => {
    await signup('dup');
    const res = await request(app).post('/api/auth/register').send({ name: 'dup', email: 'dup@test.com', password: 'secret1' });
    expect(res.status).toBe(409);
  });
  test('rejects invalid input with field-level details', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'x', email: 'nope', password: '1' });
    expect(res.status).toBe(400);
    expect(res.body.details.length).toBeGreaterThan(0);
  });
  test('wrong password gives 401, protected route without token gives 401', async () => {
    expect((await request(app).post('/api/auth/login').send({ email: 'dup@test.com', password: 'wrong' })).status).toBe(401);
    expect((await request(app).get('/api/groups')).status).toBe(401);
  });
});

describe('groups, expenses and balances', () => {
  let alice, bob, carol, group;
  beforeAll(async () => {
    alice = await signup('alice');
    bob = await signup('bob');
    carol = await signup('carol');
    group = (await request(app).post('/api/groups').set(authed(alice.token)).send({ name: 'Goa trip' })).body;
    await request(app).post(`/api/groups/${group._id}/members`).set(authed(alice.token)).send({ email: 'bob@test.com' });
  });

  test('non-members get 403', async () => {
    const res = await request(app).get(`/api/groups/${group._id}`).set(authed(carol.token));
    expect(res.status).toBe(403);
  });
  test('adding an unknown email gives 404, adding twice gives 409', async () => {
    const h = authed(alice.token);
    expect((await request(app).post(`/api/groups/${group._id}/members`).set(h).send({ email: 'ghost@test.com' })).status).toBe(404);
    expect((await request(app).post(`/api/groups/${group._id}/members`).set(h).send({ email: 'bob@test.com' })).status).toBe(409);
  });
  test('custom split that does not add up is rejected', async () => {
    const res = await request(app).post(`/api/groups/${group._id}/expenses`).set(authed(alice.token)).send({
      description: 'Dinner', amount: 1000, paidBy: alice.user._id, splitType: 'custom',
      splits: [{ user: alice.user._id, share: 300 }, { user: bob.user._id, share: 300 }],
    });
    expect(res.status).toBe(400);
  });
  test('expense -> balances -> settle-up -> settlement clears the debt', async () => {
    const h = authed(alice.token);
    const add = await request(app).post(`/api/groups/${group._id}/expenses`).set(h).send({
      description: 'Hotel', amount: 1000, paidBy: alice.user._id, splitType: 'equal',
      participants: [alice.user._id, bob.user._id],
    });
    expect(add.status).toBe(201);

    let bal = (await request(app).get(`/api/groups/${group._id}/balances`).set(h)).body;
    const of = (name) => bal.balances.find((b) => b.user.name === name).balance;
    expect(of('alice')).toBe(500);
    expect(of('bob')).toBe(-500);
    expect(bal.suggestions).toHaveLength(1);
    expect(bal.suggestions[0]).toMatchObject({ amount: 500 });

    await request(app).post(`/api/groups/${group._id}/settlements`).set(h).send({ from: bob.user._id, to: alice.user._id, amount: 500 });
    bal = (await request(app).get(`/api/groups/${group._id}/balances`).set(h)).body;
    expect(bal.balances.every((b) => b.balance === 0)).toBe(true);
    expect(bal.suggestions).toHaveLength(0);
  });
  test("only the creator can delete an expense", async () => {
    const list = (await request(app).get(`/api/groups/${group._id}/expenses`).set(authed(alice.token))).body;
    const res = await request(app).delete(`/api/groups/${group._id}/expenses/${list[0]._id}`).set(authed(bob.token));
    expect(res.status).toBe(403);
  });
});
