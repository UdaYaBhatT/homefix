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

// POST /api/bookings
// Flexible: works with serviceId+providerId OR just serviceName+category+price
const createBooking = async (req, res) => {
  try {
    const { uid } = req.user;
    const {
      serviceId, providerId,
      serviceName, serviceCategory, price,
      scheduledDate, scheduledTime, address, notes, category
    } = req.body;

    if (!scheduledDate || !scheduledTime || !address) {
      return res.status(400).json({ error: 'scheduledDate, scheduledTime, and address are required' });
    }

    // Fetch customer details
    const customerDoc = await db.collection('users').doc(uid).get();
    if (!customerDoc.exists) return res.status(404).json({ error: 'Customer profile not found. Please register first.' });
    const customer = customerDoc.data();

    const now = admin.firestore.FieldValue.serverTimestamp();

    let finalServiceName = serviceName || 'Home Service';
    let finalCategory    = serviceCategory || category || 'general';
    let finalPrice       = price || 0;
    let finalProviderId  = providerId || null;
    let finalProviderName = 'TBD';
    let finalServiceId   = serviceId || null;

    // If serviceId given, fetch real service
    if (serviceId) {
      const svcDoc = await db.collection('services').doc(serviceId).get();
      if (svcDoc.exists) {
        const svc = svcDoc.data();
        finalServiceName = svc.name;
        finalCategory    = svc.category;
        finalPrice       = svc.price;
        if (!finalProviderId) finalProviderId = svc.providerId;
      }
    }

    // If providerId given, fetch provider name
    if (finalProviderId) {
      const pvDoc = await db.collection('users').doc(finalProviderId).get();
      if (pvDoc.exists) finalProviderName = pvDoc.data().fullName || 'Provider';
    }

    // If no provider yet, assign first available provider for that category
    if (!finalProviderId) {
      const pvSnap = await db.collection('users')
        .where('role', '==', 'provider')
        .where('isActive', '==', true)
        .where('isVerified', '==', true)
        .where('category', '==', finalCategory)
        .limit(1)
        .get();
      if (!pvSnap.empty) {
        const pv = pvSnap.docs[0].data();
        finalProviderId   = pvSnap.docs[0].id;
        finalProviderName = pv.fullName || 'Provider';
      }
    }

    const bookingData = {
      customerId:      uid,
      customerName:    customer.fullName || customer.email,
      customerPhone:   customer.phone || '',
      customerEmail:   customer.email,
      providerId:      finalProviderId,
      providerName:    finalProviderName,
      serviceId:       finalServiceId,
      serviceName:     finalServiceName,
      serviceCategory: finalCategory,
      scheduledDate,
      scheduledTime,
      address,
      notes: notes || '',
      totalAmount: finalPrice,
      status: 'pending',
      paymentStatus: 'payment_pending',
      createdAt: now,
      updatedAt: now,
    };

    const docRef = await db.collection('bookings').add(bookingData);
    await docRef.update({ bookingId: docRef.id });

    // Notify provider if we have one
    if (finalProviderId) {
      await db.collection('notifications').add({
        userId:    finalProviderId,
        title:     '🔔 New Booking Request!',
        body:      `${customer.fullName || customer.email} booked ${finalServiceName} on ${scheduledDate} at ${scheduledTime}`,
        type:      'new_booking',
        relatedId: docRef.id,
        isRead:    false,
        createdAt: now,
      });
    }

    res.status(201).json({ message: 'Booking created successfully', bookingId: docRef.id });
  } catch (error) {
    console.error('createBooking error:', error);
    res.status(500).json({ error: error.message });
  }
};

// GET /api/bookings/my?role=customer|provider
const getMyBookings = async (req, res) => {
  try {
    const { uid } = req.user;
    const { role } = req.query;
    const filterField = role === 'provider' ? 'providerId' : 'customerId';
    const snapshot = await db.collection('bookings').where(filterField, '==', uid).orderBy('createdAt', 'desc').get();
    const bookings = snapshot.docs.map(doc => toPlain(doc.data()));
    res.json({ count: bookings.length, bookings });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// GET /api/bookings/:bookingId
const getBookingById = async (req, res) => {
  try {
    const doc = await db.collection('bookings').doc(req.params.bookingId).get();
    if (!doc.exists) return res.status(404).json({ error: 'Booking not found' });
    const booking = toPlain(doc.data());
    if (booking.customerId !== req.user.uid && booking.providerId !== req.user.uid) {
      return res.status(403).json({ error: 'Access denied' });
    }
    res.json({ booking });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// PATCH /api/bookings/:bookingId/status
const updateBookingStatus = async (req, res) => {
  try {
    const { uid } = req.user;
    const { bookingId } = req.params;
    const { status } = req.body;
    const valid = ['confirmed', 'in_progress', 'completed', 'cancelled'];
    if (!valid.includes(status)) return res.status(400).json({ error: `status must be one of: ${valid.join(', ')}` });

    const doc = await db.collection('bookings').doc(bookingId).get();
    if (!doc.exists) return res.status(404).json({ error: 'Booking not found' });
    const booking = doc.data();
    if (booking.customerId !== uid && booking.providerId !== uid) return res.status(403).json({ error: 'Not authorized' });

    await db.collection('bookings').doc(bookingId).update({ status, updatedAt: admin.firestore.FieldValue.serverTimestamp() });

    const notifyUid = uid === booking.providerId ? booking.customerId : booking.providerId;
    if (notifyUid) {
      await db.collection('notifications').add({
        userId: notifyUid,
        title: 'Booking Update',
        body: `${booking.serviceName} status: ${status}`,
        type: `booking_${status}`,
        relatedId: bookingId,
        isRead: false,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    }
    res.json({ message: `Status updated to '${status}'` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// PATCH /api/bookings/:bookingId/payment
const updatePaymentStatus = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { paymentStatus } = req.body;
    const valid = ['payment_pending', 'payment_accepted', 'payment_failed'];
    if (!valid.includes(paymentStatus)) return res.status(400).json({ error: 'Invalid paymentStatus' });
    const doc = await db.collection('bookings').doc(bookingId).get();
    if (!doc.exists) return res.status(404).json({ error: 'Not found' });
    if (doc.data().customerId !== req.user.uid && doc.data().providerId !== req.user.uid) return res.status(403).json({ error: 'Not authorized' });
    await db.collection('bookings').doc(bookingId).update({ paymentStatus, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
    res.json({ message: 'Payment status updated' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

module.exports = { createBooking, getMyBookings, getBookingById, updateBookingStatus, updatePaymentStatus };
