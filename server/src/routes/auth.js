const router = require('express').Router();
const validate = require('../middleware/validate');
const auth = require('../middleware/auth');
const { registerSchema, loginSchema, googleSchema } = require('../validators/schemas');
const c = require('../controllers/authController');

router.post('/register', validate(registerSchema), c.register);
router.post('/login', validate(loginSchema), c.login);
router.post('/google', validate(googleSchema), c.google);
router.get('/config', (req, res) => res.json({ googleClientId: process.env.GOOGLE_CLIENT_ID || '' }));
router.get('/me', auth, c.me);
module.exports = router;
