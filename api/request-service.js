import { randomUUID } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "./_lib/firebase-admin.js";
import { getPublicAppUrl, sendIBConnectEmail } from "./_lib/email.js";
import { sendProfessionalPush } from "./_lib/push.js";
import { verifyTurnstile } from "./_lib/turnstile.js";

const send = (res, status, body) => res.status(status).json(body);
const clean = value => typeof value === "string" ? value.trim() : "";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return send(res, 405, { error: "Method not allowed." });
  }

  const { professionalId, customerName, customerPhone, customerEmail, serviceDate, serviceDescription, turnstileToken } = req.body || {};
  if (!(await verifyTurnstile(turnstileToken, req.headers["x-forwarded-for"]?.split(",")[0]?.trim()))) {
    return send(res, 400, { error: "Please complete the security check and try again." });
  }
  const name = clean(customerName);
  const phone = clean(customerPhone).replace(/[\s()-]/g, "");
  const email = clean(customerEmail).toLowerCase();
  const description = clean(serviceDescription);

  if (typeof professionalId !== "string" || !/^[A-Za-z0-9_-]{10,150}$/.test(professionalId) ||
      name.length < 2 || name.length > 100 || !/^\+?[0-9]{10,15}$/.test(phone) ||
      !/^\S+@\S+\.\S+$/.test(email) || email.length > 254 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(clean(serviceDate)) || !description || description.length > 2000) {
    return send(res, 400, { error: "Please check your name, phone, email, requested date and service details." });
  }

  const date = new Date(serviceDate + "T00:00:00.000Z");
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== serviceDate ||
      date < new Date(new Date().toISOString().slice(0, 10) + "T00:00:00.000Z")) {
    return send(res, 400, { error: "Please choose today or a future service date." });
  }

  try {
    const profileSnap = await adminDb.collection("professionals").doc(professionalId).get();
    if (!profileSnap.exists) return send(res, 404, { error: "This professional could not be found." });
    const professional = profileSnap.data();
    if (professional.verificationStatus !== "approved" || professional.accountStatus !== "active") {
      return send(res, 403, { error: "This professional is not currently accepting requests." });
    }

    const id = randomUUID().replace(/-/g, "");
    const reference = "IC-" + id.slice(0, 8).toUpperCase();
    await adminDb.collection("serviceRequests").doc(id).create({
      reference,
      professionalId,
      professionalBusinessName: clean(professional.businessName) || "Professional",
      professionalCategory: clean(professional.category),
      professionalLocation: clean(professional.location),
      customerName: name,
      customerPhone: phone,
      customerEmail: email,
      serviceDate,
      serviceDescription: description,
      status: "pending",
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp()
    });

    const baseUrl = getPublicAppUrl(req);
    const userSnap = await adminDb.collection("users").doc(professionalId).get();
    const professionalEmail = clean(userSnap.data()?.email || professional.email).toLowerCase();
    const professionalName = clean(userSnap.data()?.fullName || professional.businessName || "there");
    const customerText = "Hello " + name + ",\n\nYour service request for " +
      (professional.businessName || "this professional") + " has been received. Its current status is PENDING.\n\nReference: " +
      reference + "\nTrack your request: " + baseUrl + "/pages/track-request.html\n\nIB Connect";
    const professionalText = "Hello " + professionalName + ",\n\nYou have received a new service request on IB Connect.\n\nReference: " +
      reference + "\nCustomer: " + name + "\nCustomer phone: " + phone + "\nCustomer email: " + email +
      "\nRequested date: " + serviceDate + "\n\nService details:\n" + description +
      "\n\nReview and respond to this request:\n" + baseUrl + "/pages/professional-requests.html\n\nIB Connect";

    const [emailSent, professionalEmailSent, pushResult] = await Promise.all([
      sendIBConnectEmail({ to: email, subject: "IB Connect request received · " + reference, text: customerText })
        .catch(error => { console.error("Customer confirmation email failed:", error); return false; }),
      sendIBConnectEmail({ to: professionalEmail, subject: "New service request · " + reference, text: professionalText })
        .catch(error => { console.error("Professional new-request email failed:", error); return false; }),
      sendProfessionalPush(professionalId, {
        title: "New service request",
        body: name + " sent a request for " + (clean(professional.businessName) || "your business") + ".",
        url: baseUrl + "/pages/professional-requests.html"
      })
    ]);

    return send(res, 201, {
      success: true,
      reference,
      emailSent,
      professionalEmailSent,
      pushSent: pushResult.sent || 0,
      message: "Your service request has been sent successfully."
    });
  } catch (error) {
    console.error("Service request submission failed:", error);
    return send(res, 500, { error: "We couldn't send your request right now. Please try again." });
  }
}
