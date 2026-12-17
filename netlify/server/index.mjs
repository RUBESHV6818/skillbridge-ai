import app from '../../skillbridge-backend/src/app.js';
import database from '../../skillbridge-backend/src/services/database.js';

process.env.RESUME_STORAGE_DIR ||= '/tmp/skillbridge-resumes';
await database.connectToDatabase();

export const config = {
  path: ['/api', '/api/*', '/health/*'],
  region: 'fra',
};

export default app;
