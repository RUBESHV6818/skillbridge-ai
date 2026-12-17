import database from '../../skillbridge-backend/src/services/database.js';
import reminders from '../../skillbridge-backend/src/services/roadmapReminderScheduler.js';

export const config = { schedule: '30 3 * * 1' }; // 09:00 Asia/Kolkata (UTC+05:30)

export const handler = async () => {
  try {
    await database.connectToDatabase();
    const count = await reminders.sendDueRoadmapReminders();
    return { statusCode: 200, body: JSON.stringify({ ok: true, checked: count }) };
  } catch (error) {
    console.error(`[Roadmap Reminders] Scheduled run failed: ${error.code || error.message}`);
    return { statusCode: 500, body: JSON.stringify({ ok: false }) };
  }
};
