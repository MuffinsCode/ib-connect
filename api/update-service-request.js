import { adminAuth, adminDb } from "./_lib/firebase-admin.js";
const send = (res, status, body) => res.status(status).json(body);
export default async function handler(req, res) {
  if (req.method !== "PATCH") { res.setHeader("Allow", "PATCH"); return send(res, 405, { error: "Method not allowed." }); }
  const token = String(req.headers.authorization || "").match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return send(res, 401, { error: "Please sign in again." });
  const { requestId, status } = req.body || {};
  if (typeof requestId !== "string" || !/^[a-f0-9]{32}$/.test(requestId) || !["accepted", "declined"].includes(status)) {
    return send(res, 400, { error: "Invalid request update." });
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const ref = adminDb.collection("serviceRequests").doc(requestId);
    const result = await adminDb.runTransaction(async tx => {
      const [profile, request] = await Promise.all([
        tx.get(adminDb.collection("professionals").doc(decoded.uid)), tx.get(ref)
      ]);
      if (!profile.exists || profile.data().verificationStatus !== "approved" || profile.data().accountStatus !== "active") return "forbidden";
      if (!request.exists || request.data().professionalId !== decoded.uid) return "not_found";
      if (request.data().status !== "pending") return "already_updated";
      tx.update(ref, { status, updatedAt: new Date() });
      return "updated";
    });
    if (result === "forbidden") return send(res, 403, { error: "An approved professional account is required." });
    if (result === "not_found") return send(res, 404, { error: "Service request not found." });
    if (result === "already_updated") return send(res, 409, { error: "This request has already been updated." });
    return send(res, 200, { success: true, status });
  } catch (error) {
    console.error("Updating service request failed:", error);
    return send(res, 401, { error: "Your session could not be verified." });
  }
}
