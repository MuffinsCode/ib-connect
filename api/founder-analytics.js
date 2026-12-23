import { adminAuth, adminDb } from "./_lib/firebase-admin.js";
const send = (res, status, body) => res.status(status).json(body);

export default async function handler(req, res) {
  if (req.method !== "GET") { res.setHeader("Allow", "GET"); return send(res, 405, { error: "Method not allowed." }); }
  const token = String(req.headers.authorization || "").match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return send(res, 401, { error: "Founder sign-in required." });
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (decoded.role !== "founder_admin") return send(res, 403, { error: "Founder access required." });
    const [profileSnap, dailySnap] = await Promise.all([
      adminDb.collection("professionals").get(),
      adminDb.collection("professionalAnalyticsDaily").where("date", ">=", startKey).get()
    ]);
    const profiles = profileSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }))
      .filter(p => p.verificationStatus === "approved" && p.accountStatus === "active");
    const activeIds = new Set(profiles.map(p => p.id));
    const totals = profiles.reduce((sum, p) => {
      sum.profileViews += Number(p.profileViews) || 0;
      sum.whatsappClicks += Number(p.whatsappClicks) || 0;
      sum.phoneClicks += Number(p.phoneClicks) || 0;
      sum.bookingFormOpens += Number(p.bookingFormOpens) || 0;
      return sum;
    }, { profileViews: 0, whatsappClicks: 0, phoneClicks: 0, bookingFormOpens: 0 });
    const shape = p => ({
      id: p.id, businessName: p.businessName || "Unnamed business",
      category: p.category || "—", location: p.location || "—",
      profileViews: Number(p.profileViews) || 0,
      whatsappClicks: Number(p.whatsappClicks) || 0,
      phoneClicks: Number(p.phoneClicks) || 0,
      bookingFormOpens: Number(p.bookingFormOpens) || 0
    });
    const mostViewed = [...profiles].sort((a,b) => (Number(b.profileViews)||0) - (Number(a.profileViews)||0)).slice(0,10).map(shape);
    const mostContacted = [...profiles].sort((a,b) =>
      ((Number(b.whatsappClicks)||0)+(Number(b.phoneClicks)||0)) -
      ((Number(a.whatsappClicks)||0)+(Number(a.phoneClicks)||0))
    ).slice(0,10).map(shape);
    const start = new Date();
    start.setUTCDate(start.getUTCDate() - 13);
    const startKey = start.toISOString().slice(0,10);
    const trendMap = new Map();
    for (let i=0;i<14;i++) {
      const date = new Date(start);
      date.setUTCDate(start.getUTCDate()+i);
      const key = date.toISOString().slice(0,10);
      trendMap.set(key, { date:key, profileViews:0, whatsappClicks:0, phoneClicks:0, bookingFormOpens:0 });
    }
    dailySnap.docs.forEach(doc => {
      const value = doc.data();
      if (!activeIds.has(value.professionalId) || value.date < startKey || !trendMap.has(value.date)) return;
      const day = trendMap.get(value.date);
      for (const field of Object.keys(day).filter(key => key !== "date")) day[field] += Number(value[field]) || 0;
    });
    return send(res, 200, {
      totals, activeProfessionals: profiles.length, mostViewed, mostContacted,
      dailyTrend: [...trendMap.values()], updatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Founder analytics request failed:", error);
    return send(res, 401, { error: "Your founder session could not be verified." });
  }
}
