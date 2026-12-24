import { createHash } from "node:crypto";
import { getMessaging } from "firebase-admin/messaging";
import { adminDb } from "./firebase-admin.js";

export async function sendProfessionalPush(uid, { title, body, url }) {
  try {
    const collection = adminDb.collection("professionals").doc(uid).collection("pushTokens");
    const snapshot = await collection.get();
    if (snapshot.empty) return { sent: 0 };

    const docs = snapshot.docs.filter(doc => typeof doc.data().token === "string" && doc.data().token);
    if (!docs.length) return { sent: 0 };

    let sent = 0;
    for (let start = 0; start < docs.length; start += 500) {
      const batch = docs.slice(start, start + 500);
      const tokens = batch.map(doc => doc.data().token);
      const result = await getMessaging().sendEachForMulticast({
        tokens,
        notification: { title, body },
        data: { url: url || "/pages/professional-requests.html" },
        webpush: {
          notification: { title, body, icon: "/favicon.ico", badge: "/favicon.ico" },
          fcmOptions: { link: url || "/pages/professional-requests.html" }
        }
      });
      sent += result.successCount;
      const stale = [];
      result.responses.forEach((item, index) => {
        if (!item.success && ["messaging/registration-token-not-registered", "messaging/invalid-registration-token"].includes(item.error?.code)) {
          stale.push(batch[index].ref.delete());
        }
      });
      if (stale.length) await Promise.all(stale);
    }
    return { sent };
  } catch (error) {
    console.error("Professional browser push delivery failed:", error);
    return { sent: 0, error: true };
  }
}
