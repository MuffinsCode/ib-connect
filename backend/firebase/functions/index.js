import { createHash } from "node:crypto";
import { initializeApp } from "firebase-admin/app";
import { FieldValue, Timestamp, getFirestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";

initializeApp();

const db = getFirestore();
const REGION = "africa-south1";
const EVENT_TTL_DAYS = 30;

function validateProfileEvent(professionalId, eventId, eventType) {
  if (
    typeof professionalId !== "string" ||
    !/^[A-Za-z0-9_-]{10,150}$/.test(professionalId) ||
    typeof eventId !== "string" ||
    !/^[A-Za-z0-9_-]{20,100}$/.test(eventId) ||
    !["profile_view", "whatsapp_click", "phone_click", "booking_form_open"].includes(eventType)
  ) {
    throw new HttpsError("invalid-argument", "A valid professional and activity event are required.");
  }
}

/**
 * Records one profile view per browser tab session.
 * The transaction prevents retries and duplicate requests inflating counters.
 */
export const recordProfessionalProfileView = onCall(
  { region: REGION, enforceAppCheck: false },
  async (request) => {
    const { professionalId, visitId } = request.data || {};
    validateProfileEvent(professionalId, visitId, "profile_view");

    return recordProfessionalEvent(professionalId, visitId, "profile_view");
  }
);

/**
 * Records customer engagement actions without exposing writable analytics
 * documents to browsers. Each user action receives a unique event ID.
 */
export const recordProfessionalEngagement = onCall(
  { region: REGION, enforceAppCheck: false },
  async (request) => {
    const { professionalId, eventId, eventType } = request.data || {};
    validateProfileEvent(professionalId, eventId, eventType);

    if (eventType === "profile_view") {
      throw new HttpsError("invalid-argument", "Use the profile view tracker for profile views.");
    }

    return recordProfessionalEvent(professionalId, eventId, eventType);
  }
);

async function recordProfessionalEvent(professionalId, clientEventId, eventType) {
  const counterFields = {
    profile_view: "profileViews",
    whatsapp_click: "whatsappClicks",
    phone_click: "phoneClicks",
    booking_form_open: "bookingFormOpens"
  };

  const professionalRef = db.collection("professionals").doc(professionalId);
  const legacyViewEvent = eventType === "profile_view";
  const eventId = createHash("sha256")
    .update(legacyViewEvent ? `${professionalId}:${clientEventId}` : `${professionalId}:${eventType}:${clientEventId}`)
    .digest("hex");
  const eventCollection = legacyViewEvent ? "profileViewEvents" : "professionalAnalyticsEvents";
  const eventRef = db.collection(eventCollection).doc(eventId);

  try {
    return await db.runTransaction(async (transaction) => {
      const [professionalSnapshot, eventSnapshot] = await Promise.all([
        transaction.get(professionalRef),
        transaction.get(eventRef)
      ]);

      if (!professionalSnapshot.exists) {
        throw new HttpsError("not-found", "This professional profile is unavailable.");
      }

      const professional = professionalSnapshot.data();
      if (
        professional.verificationStatus !== "approved" ||
        professional.accountStatus !== "active"
      ) {
        throw new HttpsError("failed-precondition", "This professional profile is not public.");
      }

      if (eventSnapshot.exists) return { counted: false };

      const counterUpdate = { [counterFields[eventType]]: FieldValue.increment(1) };
      if (legacyViewEvent) counterUpdate.updatedAt = FieldValue.serverTimestamp();
      transaction.update(professionalRef, counterUpdate);

      transaction.create(eventRef, {
        professionalId,
        eventType,
        createdAt: FieldValue.serverTimestamp(),
        expiresAt: Timestamp.fromMillis(
          Date.now() + EVENT_TTL_DAYS * 24 * 60 * 60 * 1000
        )
      });

      return { counted: true };
    });
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    console.error("Professional activity could not be recorded:", error);
    throw new HttpsError("internal", "The activity could not be recorded.");
  }
}
