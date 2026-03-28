const { db, admin } = require('../config/firebase');

const toPlain = (data) => {
  if (!data) return data;
  const result = { ...data };
  for (const key of Object.keys(result)) {
    if (result[key] && typeof result[key].toDate === 'function') {
      result[key] = result[key].toDate().toISOString();
    }
  }
  return result;
};

// Only allow admin role
const requireAdmin = async (uid) => {
  const doc = await db.collection('users').doc(uid).get();
  if (!doc.exists || doc.data().role !== 'admin') {
    throw { status: 403, message: 'Admin access required' };
  }
};

// GET /api/admin/stats  — homepage counters
const getStats = async (req, res) => {
  try {
    await requireAdmin(req.user.uid);

    const [usersSnap, bookingsSnap, ratingsSnap, providersSnap] = await Promise.all([
      db.collection('users').get(),
      db.collection('bookings').get(),
      db.collection('ratings').get(),
      db.collection('users').where('role', '==', 'provider').where('isVerified', '==', true).get(),
    ]);

    const completedBookings = bookingsSnap.docs.filter(d => d.data().status === 'completed');
    let totalRating = 0;
    ratingsSnap.docs.forEach(d => { totalRating += d.data().rating || 0; });
    const avgRating = ratingsSnap.size > 0 ? (totalRating / ratingsSnap.size).toFixed(1) : 0;

    res.json({
      totalUsers: usersSnap.size,
      totalBookings: bookingsSnap.size,
      completedServices: completedBookings.length,
      verifiedProfessionals: providersSnap.size,
      averageRating: avgRating,
      totalRatings: ratingsSnap.size,
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Server error' });
  }
};

// GET /api/admin/providers  — all providers for admin review
const getAllProvidersAdmin = async (req, res) => {
  try {
    await requireAdmin(req.user.uid);
    const snap = await db.collection('users').where('role', '==', 'provider').orderBy('createdAt', 'desc').get();
    const providers = snap.docs.map(doc => ({ id: doc.id, ...toPlain(doc.data()) }));
    res.json({ count: providers.length, providers });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Server error' });
  }
};

// PATCH /api/admin/providers/:uid/verify  — approve or reject a provider
const setProviderVerified = async (req, res) => {
  try {
    await requireAdmin(req.user.uid);
    const { uid } = req.params;
    const { isVerified } = req.body;

    await db.collection('users').doc(uid).update({
      isVerified: !!isVerified,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Notify provider
    await db.collection('notifications').add({
      userId: uid,
      title: isVerified ? '✅ Account Verified!' : '❌ Verification Rejected',
      body: isVerified
        ? 'Congratulations! Your provider account has been verified by admin. You can now receive bookings.'
        : 'Your provider verification was not approved. Please contact support.',
      type: 'account_verified',
      isRead: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    res.json({ message: `Provider ${isVerified ? 'verified' : 'unverified'} successfully` });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Server error' });
  }
};

// PATCH /api/admin/providers/:uid/active  — activate or deactivate
const setProviderActive = async (req, res) => {
  try {
    await requireAdmin(req.user.uid);
    const { uid } = req.params;
    const { isActive } = req.body;
    await db.collection('users').doc(uid).update({
      isActive: !!isActive,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    res.json({ message: `Provider ${isActive ? 'activated' : 'deactivated'}` });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Server error' });
  }
};

// PATCH /api/admin/stats/update  — manually set homepage counters
const updateSiteStats = async (req, res) => {
  try {
    await requireAdmin(req.user.uid);
    const { verifiedProfessionals, completedServices, averageRating } = req.body;

    await db.collection('siteConfig').doc('stats').set({
      verifiedProfessionals: verifiedProfessionals || null,
      completedServices: completedServices || null,
      averageRating: averageRating || null,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedBy: req.user.uid,
    }, { merge: true });

    res.json({ message: 'Site stats updated successfully' });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Server error' });
  }
};

// GET /api/admin/bookings  — all bookings
const getAllBookings = async (req, res) => {
  try {
    await requireAdmin(req.user.uid);
    const snap = await db.collection('bookings').orderBy('createdAt', 'desc').get();
    const bookings = snap.docs.map(doc => ({ id: doc.id, ...toPlain(doc.data()) }));
    res.json({ count: bookings.length, bookings });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Server error' });
  }
};

// GET /api/admin/users  — all users
const getAllUsers = async (req, res) => {
  try {
    await requireAdmin(req.user.uid);
    const snap = await db.collection('users').orderBy('createdAt', 'desc').get();
    const users = snap.docs.map(doc => ({ id: doc.id, ...toPlain(doc.data()) }));
    res.json({ count: users.length, users });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Server error' });
  }
};

module.exports = {
  getStats,
  getAllProvidersAdmin,
  setProviderVerified,
  setProviderActive,
  updateSiteStats,
  getAllBookings,
  getAllUsers,
};
