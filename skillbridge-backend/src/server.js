require('dotenv').config();
const app = require('./app');
const { connectToDatabase } = require('./services/database');
const { getEmailDeliveryStatus, verifyEmailTransport } = require('./services/emailService');
const { startRoadmapReminderScheduler } = require('./services/roadmapReminderScheduler');

async function startServer() {
  await connectToDatabase();
  startRoadmapReminderScheduler();
  await verifyEmailTransport();
  const port = process.env.PORT || 5001;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running on port ${port}`);
    if (getEmailDeliveryStatus().mode === 'resend') console.info('[Email Service] Resend API configured.');
  });
}

startServer().catch((error) => {
  console.error('Backend startup failed:', error);
  process.exit(1);
});
