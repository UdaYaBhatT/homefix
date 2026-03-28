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

// POST /api/feedback  — public, anyone can submit (contact form or chat widget)
const submitFeedback = async (req, res) => {
  try {
    const { name, email, phone, subject, message, source } = req.body;
    if (!name || !message) {
      return res.status(400).json({ error: 'name and message are required' });
    }

    const now = admin.firestore.FieldValue.serverTimestamp();
    const docRef = await db.collection('feedback').add({
      name:    name.trim(),
      email:   email?.trim()   || '',
      phone:   phone?.trim()   || '',
      subject: subject?.trim() || 'General Inquiry',
      message: message.trim(),
      source:  source || 'contact_form', // 'contact_form' | 'chat_widget'
      isRead:  false,
      isReplied: false,
      createdAt: now,
    });

    res.status(201).json({ message: 'Feedback submitted successfully', id: docRef.id });
  } catch (error) {
    console.error('submitFeedback error:', error);
    res.status(500).json({ error: error.message });
  }
};

// GET /api/feedback  — admin only
const getAllFeedback = async (req, res) => {
  try {
    // verify admin
    const userDoc = await db.collection('users').doc(req.user.uid).get();
    if (!userDoc.exists || userDoc.data().role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const snap = await db.collection('feedback').orderBy('createdAt', 'desc').get();
    const feedbacks = snap.docs.map(doc => ({ id: doc.id, ...toPlain(doc.data()) }));
    res.json({ count: feedbacks.length, feedbacks });
  } catch (error) {
    console.error('getAllFeedback error:', error);
    res.status(500).json({ error: error.message });
  }
};

// PATCH /api/feedback/:id/read  — mark as read
const markFeedbackRead = async (req, res) => {
  try {
    const userDoc = await db.collection('users').doc(req.user.uid).get();
    if (!userDoc.exists || userDoc.data().role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }
    await db.collection('feedback').doc(req.params.id).update({ isRead: true });
    res.json({ message: 'Marked as read' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// DELETE /api/feedback/:id  — admin delete
const deleteFeedback = async (req, res) => {
  try {
    const userDoc = await db.collection('users').doc(req.user.uid).get();
    if (!userDoc.exists || userDoc.data().role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }
    await db.collection('feedback').doc(req.params.id).delete();
    res.json({ message: 'Deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

module.exports = { submitFeedback, getAllFeedback, markFeedbackRead, deleteFeedback };
