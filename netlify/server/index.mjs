process.env.RESUME_STORAGE_DIR ||= '/tmp/skillbridge-resumes';

const [{ default: app }, { default: database }] = await Promise.all([
  import('../../skillbridge-backend/src/app.js'),
  import('../../skillbridge-backend/src/services/database.js'),
]);
await database.connectToDatabase();

export const config = {
  path: ['/api', '/api/*', '/health/*'],
  region: 'fra',
};

export default app;
