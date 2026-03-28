/**
 * create-admin.js
 * ─────────────────────────────────────────────────────────────────────
 * Run this ONCE to set an existing user's role to 'admin' in Firestore.
 *
 * Usage:
 *   node create-admin.js <email>
 *
 * Example:
 *   node create-admin.js admin@homefix.com
 *
 * The user must already have signed up via the website first.
 * This script just upgrades their Firestore role to 'admin'.
 * ─────────────────────────────────────────────────────────────────────
 */

const { db, admin } = require('./src/config/firebase');

async function makeAdmin(email) {
  if (!email) {
    console.error('❌  Usage: node create-admin.js <email>');
    process.exit(1);
  }

  console.log(`\n🔍  Looking up user with email: ${email}`);

  try {
    // 1. Find Firebase Auth user by email
    const firebaseUser = await admin.auth().getUserByEmail(email);
    const uid = firebaseUser.uid;
    console.log(`✅  Found Firebase user: ${uid}`);

    // 2. Check if Firestore profile exists
    const userDoc = await db.collection('users').doc(uid).get();

    if (!userDoc.exists) {
      // Create admin profile if it doesn't exist
      await db.collection('users').doc(uid).set({
        uid,
        fullName:   email.split('@')[0],
        email,
        phone:      '',
        role:       'admin',
        address:    '',
        category:   '',
        profileImage: '',
        isActive:   true,
        isVerified: true,
        isOnline:   false,
        rating:     0,
        reviewCount: 0,
        completedJobs: 0,
        hourlyRate:  0,
        experience:  0,
        skills:      [],
        bio:         '',
        fcmToken:    '',
        createdAt:   admin.firestore.FieldValue.serverTimestamp(),
        updatedAt:   admin.firestore.FieldValue.serverTimestamp(),
      });
      console.log(`✅  Created new admin profile in Firestore`);
    } else {
      // Update existing profile to admin
      await db.collection('users').doc(uid).update({
        role:      'admin',
        isVerified: true,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      const prev = userDoc.data();
      console.log(`✅  Updated role from '${prev.role}' → 'admin' in Firestore`);
    }

    console.log('\n🎉  Done! Admin account ready:');
    console.log(`    Email:    ${email}`);
    console.log(`    UID:      ${uid}`);
    console.log(`    Role:     admin`);
    console.log('\n    👉 Now log in at: http://localhost:3000/login/admin\n');

  } catch (err) {
    if (err.code === 'auth/user-not-found') {
      console.error(`\n❌  No Firebase user found with email: ${email}`);
      console.error(`    The user must sign up at the website first, then run this script.\n`);
    } else {
      console.error(`\n❌  Error: ${err.message}\n`);
    }
    process.exit(1);
  }

  process.exit(0);
}

makeAdmin(process.argv[2]);
