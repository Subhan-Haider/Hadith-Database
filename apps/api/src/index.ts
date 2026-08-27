import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { prisma } from '@hadith-db/db';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

// Security Middlewares
app.use(helmet());
app.use(cors({ origin: '*' })); // Adjust origin for production
app.use(express.json({ limit: '50mb' })); // Large payload support for dataset import

// Rate Limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // Limit each IP to 1000 requests per `window` (here, per 15 minutes)
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', apiLimiter);

// Health Check
app.get('/health', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: 'ok', database: 'connected' });
  } catch (error) {
    res.status(500).json({ status: 'error', database: 'disconnected' });
  }
});

import { publicRouter } from './routes/public';
import { adminRouter } from './routes/admin';
import authRouter from './routes/auth';

// Setup Public API Routes
app.use('/api/v1', publicRouter);

// Setup Auth Routes
app.use('/api/v1/auth', authRouter);

// Setup Admin API Routes
app.use('/api/v1/admin', adminRouter);

// Start Server
app.listen(PORT, () => {
  console.log(`Hadith DB API Server running on port ${PORT}`);
});
