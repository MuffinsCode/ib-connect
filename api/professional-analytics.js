import { adminAuth, adminDb } from "./_lib/firebase-admin.js";
const send = (res, status, body) => res.status(status).json(body);
const dayKey = date => date.toISOString().slice(0, 10);

export default async function handler(req, res) {
  if (req.method !== "GET") { res.setHeader("Allow", "GET"); return send(res, 405, { error: "Method not allowed." }); }
  const token = String(req.headers.authorization || "").match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return send(res, 401, { error: "Please sign in again." });
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const snap = await adminDb.collection("professionals").doc(decoded.uid).get();
    if (!snap.exists) return send(res, 404, { error: "Professional profile not found." });
    const p = snap.data();
    if (p.verificationStatus !== "approved" || p.accountStatus !== "active") return send(res, 403, { error: "Analytics are available after your profile is approved and active." });

    const today = new Date();
    const dates = Array.from({ length: 14 }, (_, index) => {
      const date = new Date(today);
      date.setUTCDate(today.getUTCDate() - (13 - index));
      return dayKey(date);
    });
    const dailyDocs = await Promise.all(dates.map(date =>
      adminDb.collection("professionalAnalyticsDaily").doc(`${decoded.uid}_${date}`).get()
    ));
    const dailyTrend = dailyDocs.map((daily, index) => {
      const value = daily.exists ? daily.data() : {};
      return {
        date: dates[index],
        profileViews: Number(value.profileViews) || 0,
        whatsappClicks: Number(value.whatsappClicks) || 0,
        phoneClicks: Number(value.phoneClicks) || 0,
        bookingFormOpens: Number(value.bookingFormOpens) || 0
      };
    });
    return send(res, 200, {
      profileViews: Number(p.profileViews) || 0,
      whatsappClicks: Number(p.whatsappClicks) || 0,
      phoneClicks: Number(p.phoneClicks) || 0,
      bookingFormOpens: Number(p.bookingFormOpens) || 0,
      averageRating: Number(p.averageRating) || 0,
      totalReviews: Number(p.totalReviews) || 0,
      updatedAt: p.analyticsUpdatedAt?.toDate?.()?.toISOString() || null,
      dailyTrend
    });
  } catch (error) {
    console.error("Professional analytics request failed:", error);
    return send(res, 401, { error: "Your session could not be verified." });
  }
}
