const express = require('express');
const { startSession, createFollowUp, submitAnswers, getLatestResults } = require('../controllers/interviewController');

const router = express.Router();
router.post('/start', startSession);
router.get('/latest', getLatestResults);
router.post('/:id/follow-up', createFollowUp);
router.post('/:id/submit', submitAnswers);

module.exports = router;
