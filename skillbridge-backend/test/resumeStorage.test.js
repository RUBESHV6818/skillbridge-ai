const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { getResumeStorageDir } = require('../src/services/resumeStorage');

test('uses the configured resume storage directory consistently', () => {
  const previous = process.env.RESUME_STORAGE_DIR;
  process.env.RESUME_STORAGE_DIR = path.join('private-data', 'resumes');

  try {
    assert.equal(getResumeStorageDir(), path.resolve('private-data', 'resumes'));
  } finally {
    if (previous === undefined) delete process.env.RESUME_STORAGE_DIR;
    else process.env.RESUME_STORAGE_DIR = previous;
  }
});

test('defaults resumes to the backend private uploads directory', () => {
  const previous = process.env.RESUME_STORAGE_DIR;
  delete process.env.RESUME_STORAGE_DIR;

  try {
    assert.equal(
      getResumeStorageDir(),
      path.resolve(__dirname, '../uploads/resumes'),
    );
  } finally {
    if (previous !== undefined) process.env.RESUME_STORAGE_DIR = previous;
  }
});
