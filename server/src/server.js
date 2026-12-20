require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/db');

if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not set (copy .env.example to .env)');

const port = process.env.PORT || 5000;
connectDB()
  .then(() => app.listen(port, () => console.log(`Splitwell running on http://localhost:${port}`)))
  .catch((err) => {
    console.error('Failed to start:', err.message);
    process.exit(1);
  });
