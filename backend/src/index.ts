import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import { publicRoutes } from './routes/public.routes';
import { authRoutes } from './routes/auth.routes';
import { adminRoutes } from './routes/admin.routes';
import swaggerUi from 'swagger-ui-express';
import { openApiSpec } from './lib/openapi';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ALLOWLIST?.split(',') || ['http://localhost:5173'],
  credentials: true,
}));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

// Health Check
app.get('/api/v1/health', (_req, res) => {
  res.json({ success: true, data: { status: 'ok', uptimeSeconds: Math.floor(process.uptime()) } });
});

app.use('/api/v1/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

// Mounted Routes
app.use('/api/v1', publicRoutes);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/admin', adminRoutes);

app.listen(PORT, () => {
  console.log(`Backend server running at http://localhost:${PORT}`);
});