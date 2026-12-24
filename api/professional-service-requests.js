import { adminAuth, adminDb } from "./_lib/firebase-admin.js";

const send = (res, status, body) => res.status(status).json(body);

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return send(res, 405, { error: "Method not allowed." });
  }

  const token = String(req.headers.authorization || "").match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return send(res, 401, { error: "Please sign in again." });

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const profile = await adminDb.collection("professionals").doc(decoded.uid).get();

    if (!profile.exists || profile.data().verificationStatus !== "approved" || profile.data().accountStatus !== "active") {
      return send(res, 403, { error: "An approved professional account is required." });
    }

    const snapshot = await adminDb.collection("serviceRequests")
      .where("professionalId", "==", decoded.uid)
      .limit(100)
      .get();

    const requests = snapshot.docs.map((document) => {
      const value = document.data();
      return {
        id: document.id,
        reference: value.reference || "",
        customerName: value.customerName || "",
        customerPhone: value.customerPhone || "",
        customerEmail: value.customerEmail || "",
        serviceDate: value.serviceDate || "",
        serviceDescription: value.serviceDescription || "",
        status: value.status || "pending",
        createdAt: value.createdAt?.toDate?.()?.toISOString() || null,
        updatedAt: value.updatedAt?.toDate?.()?.toISOString?.() || value.updatedAt?.toISOString?.() || null
      };
    }).sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));

    res.setHeader("Cache-Control", "no-store, max-age=0");
    return send(res, 200, { requests });
  } catch (error) {
    console.error("Loading service requests failed:", error);
    return send(res, 401, { error: "Your session could not be verified." });
  }
}
