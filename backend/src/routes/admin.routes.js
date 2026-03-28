const express = require('express');
const router  = express.Router();
const {
  getStats,
  getAllProvidersAdmin,
  setProviderVerified,
  setProviderActive,
  updateSiteStats,
  getAllBookings,
  getAllUsers,
} = require('../controllers/admin.controller');
const { verifyToken } = require('../middleware/auth.middleware');

router.use(verifyToken);

router.get('/stats',                       getStats);
router.get('/providers',                   getAllProvidersAdmin);
router.patch('/providers/:uid/verify',     setProviderVerified);
router.patch('/providers/:uid/active',     setProviderActive);
router.patch('/stats/update',              updateSiteStats);
router.get('/bookings',                    getAllBookings);
router.get('/users',                       getAllUsers);

// Feedback/messages — shortcut for admin dashboard
const { getAllFeedback, markFeedbackRead, deleteFeedback } = require('../controllers/feedback.controller');
router.get('/feedback',          getAllFeedback);
router.patch('/feedback/:id/read', markFeedbackRead);
router.delete('/feedback/:id',   deleteFeedback);

module.exports = router;
