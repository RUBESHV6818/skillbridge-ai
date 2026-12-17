const bcrypt = require('bcryptjs');
const User = require('../models/User');

async function ensureInitialAdmin() {
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || '');
  const name = String(process.env.ADMIN_NAME || 'SkillBridge Administrator').trim();

  if (!email && !password) {
    if (process.env.NODE_ENV === 'production') throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD to provision the first administrator account.');
    console.warn('[Admin] ADMIN_EMAIL/ADMIN_PASSWORD are unset; no bootstrap administrator was created.');
    return;
  }
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('ADMIN_EMAIL must be a valid email address.');

  const existing = await User.findOne({ email });
  if (existing) {
    if (existing.role !== 'admin') throw new Error('ADMIN_EMAIL belongs to a non-admin account. Use a separate administrator email.');
    if (!existing.verified || existing.approvalStatus !== 'approved') {
      existing.verified = true;
      existing.approvalStatus = 'approved';
      await existing.save();
    }
    console.info('[Admin] Configured administrator account is ready.');
    return;
  }

  if (password.length < 12 || password.length > 128) throw new Error('ADMIN_PASSWORD must contain at least 12 characters and no more than 128 characters.');
  await User.create({ name: name || 'SkillBridge Administrator', email, password: await bcrypt.hash(password, 12), role: 'admin', verified: true, approvalStatus: 'approved', status: 'active' });
  console.info(`[Admin] Initial administrator account provisioned for ${email}.`);
}

module.exports = { ensureInitialAdmin };
