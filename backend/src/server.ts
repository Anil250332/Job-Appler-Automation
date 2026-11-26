import express from 'express';
import cors from 'cors';
import http from 'http';
import { config } from './config/index.js';
import { apiRouter } from './routes/index.js';
import { MongoDbConnection } from './db/mongo.connection.js';
import { LiveGatewayService } from './services/liveGateway.service.js';

const app = express();

app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

app.use('/api', apiRouter);

const server = http.createServer(app);

// Initialize Gemini Multimodal Live WebSocket Gateway
LiveGatewayService.initialize(server);

server.listen(config.port, async () => {
  console.log(`[BACKEND] AI Browser Agent backend running on http://localhost:${config.port}`);
  console.log(`[BACKEND] Gemini Live Model configured: ${config.geminiLiveModel}`);
  await MongoDbConnection.connect();
});

export default app;
