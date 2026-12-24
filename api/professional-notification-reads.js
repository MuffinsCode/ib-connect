import { createHash } from "node:crypto";
import { adminAuth, adminDb } from "./_lib/firebase-admin.js";

const send = (res, status, body) => res.status(status).json(body);
const readCollection = uid => adminDb.collection("professionals").doc(uid).collection("notificationReads");
const documentId = value => createHash("sha256").update(value).digest("hex");

async function getProfessional(uid) {
  const profile = await adminDb.collection("professionals").doc(uid).get();
  return profile.exists && profile.data().verificationStatus === "approved" && profile.data().accountStatus === "active";
}

export default async function handler(req, res) {
  if (!["GET", "POST"].includes(req.method)) {
    res.setHeader("Allow", "GET, POST");
    return send(res, 405, { error: "Method not allowed." });
  }

  const token = String(req.headers.authorization || "").match(/^Bearer\\s+(.+)$/i)?.[1];
  if (!token) return send(res, 401, { error: "Please sign in again." });

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!(await getProfessional(decoded.uid))) {
      return send(res, 403, { error: "An approved professional account is required." });
    }

    const collection = readCollection(decoded.uid);
    res.setHeader("Cache-Control", "no-store, max-age=0");

    if (req.method === "GET") {
      const snapshot = await collection.limit(200).get();
      return send(res, 200, {
        readIds: snapshot.docs.map(doc => doc.data().notificationId).filter(Boolean)
      });
    }

    const ids = req.body?.notificationIds;
    if (!Array.isArray(ids) || ids.length > 100 || ids.some(id => typeof id !== "string" || !id.trim() || id.length > 300)) {
      return send(res, 400, { error: "Provide up to 100 valid notification IDs." });
    }

    const uniqueIds = [...new Set(ids)];
    const batch = adminDb.batch();
    uniqueIds.forEach(notificationId => {
      batch.set(collection.doc(documentId(notificationId)), {
        notificationId,
        readAt: new Date()
      }, { merge: true });
    });
    if (uniqueIds.length) await batch.commit();

    return send(res, 200, { success: true, saved: uniqueIds.length });
  } catch (error) {
    console.error("Saving professional notification read state failed:", error);
    return send(res, 401, { error: "Your session could not be verified." });
  }
}
