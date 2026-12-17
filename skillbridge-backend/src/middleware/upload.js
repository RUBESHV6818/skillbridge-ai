// src/middleware/upload.js
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { getResumeStorageDir } = require('../services/resumeStorage');

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = getResumeStorageDir();
    try {
      fs.mkdirSync(uploadDir, { recursive: true });
      cb(null, uploadDir);
    } catch (error) {
      cb(error);
    }
  },
  filename: function (req, file, cb) {
    // Sanitize filename and make it unique
    const timestamp = Date.now();
    const safeName = file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    cb(null, `${timestamp}-${safeName}`);
  },
});

function fileFilter(req, file, cb) {
  const extension = path.extname(file.originalname || '').toLowerCase();
  const expectedTypes = {
    '.pdf': 'application/pdf',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  };
  if (expectedTypes[extension] === file.mimetype) {
    cb(null, true);
  } else {
    const error = new Error('Invalid file type. Upload a PDF or DOCX file with the matching file extension.');
    error.status = 400;
    cb(error, false);
  }
}

const resumeUpload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
});

module.exports = { resumeUpload };
