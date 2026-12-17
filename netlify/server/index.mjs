import express from 'express';
import app from '../../skillbridge-backend/src/app.js';
import database from '../../skillbridge-backend/src/services/database.js';

process.env.RESUME_STORAGE_DIR ||= '/tmp/skillbridge-resumes';
await database.connectToDatabase();

const serverApp = express();
serverApp.use(app);

export const config = {
  path: ['/api', '/api/*', '/health/*'],
  region: 'fra',
  includedFiles: ['../../node_modules/**'],
};

export default serverApp;
