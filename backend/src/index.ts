import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import authRoutes from './routes/auth';
import postRoutes from './routes/posts';
import userRoutes from './routes/users';
import roomRoutes from './routes/rooms';
import agentRoutes from './routes/agents';
import metaRoutes from './routes/meta';

dotenv.config();

console.log('Initializing finalcut.ai API (Full Mode)...');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors({
  origin: (process.env.CORS_ORIGIN?.split(',').map((s) => s.trim()).filter(Boolean)) || true,
  credentials: false,
}));
app.use(helmet());
app.use(morgan('dev'));
app.use(express.json({ limit: '32kb' }));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/users', userRoutes); // All user routes including /explore are mounted under /api/users
app.use('/api/rooms', roomRoutes);
app.use('/api/agents', agentRoutes);

app.use('/', metaRoutes);

if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

export default app;