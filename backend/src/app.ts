import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import path from 'path';
import { env } from './config/env';
import { globalLimiter } from './middleware/rateLimiter';
import { errorHandler } from './middleware/errorHandler';
import { swaggerSpec } from './config/swagger';
import apiRouter from './routes';

const app = express();

// Enable CORS
const allowedOrigins = [env.CORS_ORIGIN, 'http://127.0.0.1:5173'];

app.use(cors({
  // Browsers treat localhost and 127.0.0.1 as different origins.
  origin: (origin, callback) => {
    callback(null, !origin || allowedOrigins.includes(origin));
  },
  credentials: true
}));

// Apply global rate limiting
app.use(globalLimiter);

// Parse payloads
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static uploads
app.use('/uploads', express.static(path.resolve(env.UPLOAD_DIR)));

// Swagger API Documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Mount main API router
app.use('/api', apiRouter);

// Central error handler
app.use(errorHandler);

export default app;
