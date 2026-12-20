const mockVerifyIdToken = jest.fn();

jest.mock('google-auth-library', () => ({
  OAuth2Client: jest.fn(() => ({ verifyIdToken: mockVerifyIdToken })),
}));

jest.mock('../src/models/User', () => ({
  findOne: jest.fn(),
  create: jest.fn(),
}));

const User = require('../src/models/User');
const authController = require('../src/controllers/authController');
const { googleSchema } = require('../src/validators/schemas');

const runHandler = (handler, body) =>
  new Promise((resolve) => {
    const req = { body };
    const res = {
      statusCode: 200,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        resolve({ status: this.statusCode, body: payload, err: null });
      },
    };
    handler(req, res, (err) => resolve({ status: err?.status || 500, body: null, err }));
  });

describe('Google auth', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.JWT_SECRET = 'test-secret';
    process.env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
  });

  test('googleSchema requires a non-empty credential', () => {
    expect(googleSchema.safeParse({ credential: '' }).success).toBe(false);
    expect(googleSchema.safeParse({ credential: 'abc.def.ghi' }).success).toBe(true);
  });

  test('returns 503 when GOOGLE_CLIENT_ID is not configured', async () => {
    delete process.env.GOOGLE_CLIENT_ID;
    const result = await runHandler(authController.google, { credential: 'token' });
    expect(result.err.status).toBe(503);
  });

  test('returns 401 when Google token verification fails', async () => {
    mockVerifyIdToken.mockRejectedValueOnce(new Error('bad token'));
    const result = await runHandler(authController.google, { credential: 'bad' });
    expect(result.err.status).toBe(401);
  });

  test('returns 401 when email is not verified', async () => {
    mockVerifyIdToken.mockResolvedValueOnce({
      getPayload: () => ({ sub: 'g-1', email: 'a@test.com', email_verified: false }),
    });
    const result = await runHandler(authController.google, { credential: 'tok' });
    expect(result.err.status).toBe(401);
  });

  test('creates a new user for first-time Google sign-in', async () => {
    mockVerifyIdToken.mockResolvedValueOnce({
      getPayload: () => ({ sub: 'g-1', email: 'New@Test.com', email_verified: true, name: 'Asha' }),
    });
    User.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    User.create.mockResolvedValueOnce({ _id: 'u-1', name: 'Asha', email: 'new@test.com', googleId: 'g-1' });

    const result = await runHandler(authController.google, { credential: 'tok' });
    expect(result.err).toBeNull();
    expect(result.status).toBe(200);
    expect(User.create).toHaveBeenCalledWith({ name: 'Asha', email: 'new@test.com', googleId: 'g-1' });
    expect(result.body.user).toEqual({ _id: 'u-1', name: 'Asha', email: 'new@test.com' });
    expect(typeof result.body.token).toBe('string');
  });

  test('links googleId to existing email account without googleId', async () => {
    const save = jest.fn().mockResolvedValueOnce();
    const existing = { _id: 'u-2', name: 'Ravi', email: 'ravi@test.com', googleId: undefined, save };
    mockVerifyIdToken.mockResolvedValueOnce({
      getPayload: () => ({ sub: 'g-2', email: 'ravi@test.com', email_verified: true, name: 'Ravi' }),
    });
    User.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(existing);

    const result = await runHandler(authController.google, { credential: 'tok' });
    expect(result.err).toBeNull();
    expect(existing.googleId).toBe('g-2');
    expect(save).toHaveBeenCalled();
    expect(result.body.user).toEqual({ _id: 'u-2', name: 'Ravi', email: 'ravi@test.com' });
  });

  test('rejects email already linked to a different Google account with 409', async () => {
    mockVerifyIdToken.mockResolvedValueOnce({
      getPayload: () => ({ sub: 'g-new', email: 'ravi@test.com', email_verified: true }),
    });
    User.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce({
      _id: 'u-2',
      email: 'ravi@test.com',
      googleId: 'g-old',
    });

    const result = await runHandler(authController.google, { credential: 'tok' });
    expect(result.err.status).toBe(409);
  });

  test('password login returns 401 cleanly for Google-only accounts', async () => {
    User.findOne.mockReturnValueOnce({
      select: jest.fn().mockResolvedValueOnce({ _id: 'u-3', email: 'g@test.com', googleId: 'g-3' }),
    });
    const result = await runHandler(authController.login, { email: 'g@test.com', password: 'secret' });
    expect(result.err.status).toBe(401);
  });
});
