import { createHash } from "node:crypto";
import { adminAuth, adminDb } from "./_lib/firebase-admin.js";

const send = (res, status, body) => res.status(status).json(body);
const tokenId = token => createHash("sha256").update(token).digest("hex");

export default async function handler(req, res) {
  if (!["POST", "DELETE"].includes(req.method)) {
    res.setHeader("Allow", "POST, DELETE");
    return send(res, 405, { error: "Method not allowed." });
  }
  const bearer = String(req.headers.authorization || "").match(/^Bearer\s+(.+)$/i);
  if (!bearer) return send(res, 401, { error: "Please sign in again." });

  try {
    const decoded = await adminAuth.verifyIdToken(bearer[1]);
    const profileRef = adminDb.collection("professionals").doc(decoded.uid);
    const profile = await profileRef.get();
    if (!profile.exists || profile.data().verificationStatus !== "approved" || profile.data().accountStatus !== "active") {
      return send(res, 403, { error: "An approved, active professional account is required." });
    }

    const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";
    if (!token || token.length > 4096) return send(res, 400, { error: "A valid browser push token is required." });
    const ref = profileRef.collection("pushTokens").doc(tokenId(token));

    if (req.method === "DELETE") {
      await ref.delete();
      return send(res, 200, { success: true });
    }

    await ref.set({
      token,
      platform: String(req.body?.platform || "web").slice(0, 40),
      userAgent: String(req.headers["user-agent"] || "").slice(0, 300),
      updatedAt: new Date(),
      createdAt: new Date()
    }, { merge: true });
    res.setHeader("Cache-Control", "no-store, max-age=0");
    return send(res, 200, { success: true });
  } catch (error) {
    console.error("Professional push subscription failed:", error);
    return send(res, 401, { error: "Your session could not be verified." });
  }
}
