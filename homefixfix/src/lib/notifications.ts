import { collection, addDoc, serverTimestamp, query, where, onSnapshot, updateDoc, doc, writeBatch } from "firebase/firestore";
import { db } from "./firebase";

export type NotificationType =
  | "booking_new"
  | "booking_confirmed"
  | "booking_cancelled"
  | "booking_completed"
  | "provider_approved"
  | "provider_rejected"
  | "feedback_received";

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  isRead: boolean;
  bookingId?: string;
  createdAt: unknown;
}

// Send a notification to a user
export async function sendNotification(
  userId: string,
  title: string,
  message: string,
  type: NotificationType,
  bookingId?: string
) {
  try {
    await addDoc(collection(db, "notifications"), {
      userId,
      title,
      message,
      type,
      isRead: false,
      bookingId: bookingId || null,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.error("sendNotification error:", err);
  }
}

// Subscribe to notifications for a user (real-time)
export function subscribeToNotifications(
  userId: string,
  callback: (notifications: Notification[]) => void
) {
  const q = query(
    collection(db, "notifications"),
    where("userId", "==", userId)
  );
  return onSnapshot(q, (snap) => {
    const items = snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as Notification))
      .sort((a: any, b: any) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
    callback(items);
  });
}

// Mark a single notification as read
export async function markNotificationRead(notificationId: string) {
  await updateDoc(doc(db, "notifications", notificationId), { isRead: true });
}

// Mark all notifications as read for a user
export async function markAllNotificationsRead(userId: string) {
  const q = query(
    collection(db, "notifications"),
    where("userId", "==", userId),
    where("isRead", "==", false)
  );
  const { getDocs } = await import("firebase/firestore");
  const snap = await getDocs(q);
  const batch = writeBatch(db);
  snap.docs.forEach((d) => batch.update(d.ref, { isRead: true }));
  await batch.commit();
}
