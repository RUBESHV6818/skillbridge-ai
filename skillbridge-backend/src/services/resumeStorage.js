const path = require('path');
const fs = require('fs');

function getResumeStorageDir() {
  return path.resolve(
    process.env.RESUME_STORAGE_DIR || path.join(__dirname, '../../uploads/resumes'),
  );
}

function getSupabaseStorageConfig() {
  const projectUrl = String(process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const serviceKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const bucket = String(process.env.SUPABASE_RESUME_BUCKET || 'resume-files').trim();
  const configured = Boolean(projectUrl && serviceKey && bucket);
  const partiallyConfigured = Boolean(projectUrl || serviceKey);
  if (partiallyConfigured && !configured) {
    const error = new Error('Supabase resume storage requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
    error.code = 'RESUME_STORAGE_CONFIG_INVALID';
    throw error;
  }
  return { configured, projectUrl, serviceKey, bucket };
}

function isSupabaseResumeReference(filePath) {
  return typeof filePath === 'string' && filePath.startsWith('supabase://');
}

function isLocalResumePath(filePath) {
  const uploadRoot = getResumeStorageDir();
  const resolvedPath = path.resolve(String(filePath || ''));
  return resolvedPath.startsWith(`${uploadRoot}${path.sep}`);
}

function createSupabaseObjectUrl(config, objectPath, operation = 'object') {
  const encodedPath = objectPath.split('/').map(encodeURIComponent).join('/');
  return `${config.projectUrl}/storage/v1/${operation}/${encodeURIComponent(config.bucket)}/${encodedPath}`;
}

function parseSupabaseResumeReference(filePath) {
  const config = getSupabaseStorageConfig();
  const reference = String(filePath || '').slice('supabase://'.length);
  const slash = reference.indexOf('/');
  if (!config.configured || slash < 1 || reference.slice(0, slash) !== config.bucket) return null;
  const objectPath = reference.slice(slash + 1);
  if (!objectPath || objectPath.split('/').some((part) => !part || part === '.' || part === '..')) return null;
  return { config, objectPath };
}

async function storeResumeFile(file, userId) {
  const config = getSupabaseStorageConfig();
  if (!config.configured) return file.path;

  const safeName = path.basename(String(file.originalname || 'resume')).replace(/[^a-zA-Z0-9.\-_]/g, '_');
  const objectPath = `${String(userId)}/${Date.now()}-${safeName}`;
  const contents = await fs.promises.readFile(file.path);
  const response = await fetch(createSupabaseObjectUrl(config, objectPath), {
    method: 'POST',
    headers: {
      apikey: config.serviceKey,
      Authorization: `Bearer ${config.serviceKey}`,
      'Content-Type': file.mimetype || 'application/octet-stream',
      'x-upsert': 'false',
    },
    body: contents,
  });
  if (!response.ok) {
    const error = new Error(`Private resume storage upload failed (HTTP ${response.status}).`);
    error.code = 'RESUME_STORAGE_UPLOAD_FAILED';
    error.statusCode = 502;
    throw error;
  }
  return `supabase://${config.bucket}/${objectPath}`;
}

async function getStoredResumeBuffer(filePath) {
  const reference = parseSupabaseResumeReference(filePath);
  if (!reference) {
    const error = new Error('Resume file not found.');
    error.code = 'ENOENT';
    throw error;
  }
  const response = await fetch(createSupabaseObjectUrl(reference.config, reference.objectPath, 'object/authenticated'), {
    headers: {
      apikey: reference.config.serviceKey,
      Authorization: `Bearer ${reference.config.serviceKey}`,
    },
  });
  if (!response.ok) {
    const error = new Error(response.status === 404 ? 'Resume file not found.' : 'Private resume storage could not be reached.');
    error.code = response.status === 404 ? 'ENOENT' : 'RESUME_STORAGE_DOWNLOAD_FAILED';
    error.statusCode = response.status === 404 ? 404 : 502;
    throw error;
  }
  return Buffer.from(await response.arrayBuffer());
}

async function deleteStoredResumeFile(filePath) {
  if (!isSupabaseResumeReference(filePath)) return false;
  const reference = parseSupabaseResumeReference(filePath);
  if (!reference) return false;
  const response = await fetch(`${reference.config.projectUrl}/storage/v1/object/${encodeURIComponent(reference.config.bucket)}`, {
    method: 'DELETE',
    headers: {
      apikey: reference.config.serviceKey,
      Authorization: `Bearer ${reference.config.serviceKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ prefixes: [reference.objectPath] }),
  });
  if (!response.ok && response.status !== 404) {
    throw new Error(`Private resume storage delete failed (HTTP ${response.status}).`);
  }
  return true;
}

module.exports = {
  getResumeStorageDir,
  getSupabaseStorageConfig,
  isSupabaseResumeReference,
  isLocalResumePath,
  storeResumeFile,
  getStoredResumeBuffer,
  deleteStoredResumeFile,
};
