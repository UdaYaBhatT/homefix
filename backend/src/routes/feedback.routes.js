const express = require('express');
const router  = express.Router();
const { submitFeedback, getAllFeedback, markFeedbackRead, deleteFeedback } = require('../controllers/feedback.controller');
const { verifyToken } = require('../middleware/auth.middleware');

// Public: anyone submits feedback
router.post('/', submitFeedback);

// Admin only
router.get('/',           verifyToken, getAllFeedback);
router.patch('/:id/read', verifyToken, markFeedbackRead);
router.delete('/:id',     verifyToken, deleteFeedback);

module.exports = router;
