import { createHash } from "node:crypto";
import { initializeApp } from "firebase-admin/app";
import { FieldValue, Timestamp, getFirestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";

initializeApp();

const db = getFirestore();
const REGION = "africa-south1";
const EVENT_TTL_DAYS = 30;

/**
 * Counts one professional profile view per browser tab session.
 * The event document is created transactionally, so retries and duplicate
 * callable requests do not inflate the counter.
 *
 * App Check must be enabled and enforced before production deployment.
 */
export const recordProfessionalProfileView = onCall(
  {
    region: REGION,
    enforceAppCheck: false
  },
  async (request) => {
    const professionalId = request.data?.professionalId;
    const visitId = request.data?.visitId;

    if (
      typeof professionalId !== "string" ||
      !/^[A-Za-z0-9_-]{10,150}$/.test(professionalId) ||
      typeof visitId !== "string" ||
      !/^[A-Za-z0-9_-]{20,100}$/.test(visitId)
    ) {
      throw new HttpsError("invalid-argument", "A valid profile and visit session are required.");
    }

    const professionalRef = db.collection("professionals").doc(professionalId);
    const eventId = createHash("sha256")
      .update(`${professionalId}:${visitId}`)
      .digest("hex");
    const eventRef = db.collection("profileViewEvents").doc(eventId);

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

        if (eventSnapshot.exists) {
          return { counted: false };
        }

        transaction.update(professionalRef, {
          profileViews: FieldValue.increment(1),
          updatedAt: FieldValue.serverTimestamp()
        });

        transaction.create(eventRef, {
          professionalId,
          createdAt: FieldValue.serverTimestamp(),
          expiresAt: Timestamp.fromMillis(
            Date.now() + EVENT_TTL_DAYS * 24 * 60 * 60 * 1000
          )
        });

        return { counted: true };
      });
    } catch (error) {
      if (error instanceof HttpsError) throw error;
      console.error("Profile view could not be recorded:", error);
      throw new HttpsError("internal", "The profile view could not be recorded.");
    }
  }
);