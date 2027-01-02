import { adminAuth, adminDb } from "./_lib/firebase-admin.js";

const send = (res, status, body) => res.status(status).json(body);
const CLOUD_NAME = "kqwy7v2f";
const MAX_GALLERY = 30;

function validImage(image) {
  if (image === null) return true;
  if (!image || typeof image !== "object" || Array.isArray(image)) return false;
  if (typeof image.url !== "string" || typeof image.publicId !== "string") return false;
  if (image.publicId.length < 1 || image.publicId.length > 255) return false;
  try {
    const url = new URL(image.url);
    return url.protocol === "https:" &&
      url.hostname === "res.cloudinary.com" &&
      url.pathname.startsWith(`/${CLOUD_NAME}/image/upload/`) &&
      image.url.length <= 1000;
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return send(res, 405, { error: "Method not allowed." });
  }

  const token = String(req.headers.authorization || "").match(/^Bearer\\s+(.+)$/i)?.[1];
  if (!token) return send(res, 401, { error: "Please sign in again." });

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const profileRef = adminDb.collection("professionals").doc(decoded.uid);
    const profileSnap = await profileRef.get();

    if (!profileSnap.exists) return send(res, 404, { error: "Professional profile not found." });
    const profile = profileSnap.data();
    if (profile.verificationStatus !== "approved" || profile.accountStatus !== "active") {
      return send(res, 403, { error: "Only active, approved professionals can manage business images." });
    }

    const { profileImage, coverImage, galleryImages } = req.body || {};
    if (!validImage(profileImage) || !validImage(coverImage) ||
        !Array.isArray(galleryImages) || galleryImages.length > MAX_GALLERY ||
        !galleryImages.every(validImage)) {
      return send(res, 400, { error: "One or more image details are invalid. Please reselect your images." });
    }

    await profileRef.update({
      profileImage,
      coverImage,
      galleryImages,
      updatedAt: new Date()
    });

    return send(res, 200, { saved: true });
  } catch (error) {
    console.error("Saving professional images failed:", error);
    if (error.code === "auth/id-token-expired" || error.code === "auth/argument-error") {
      return send(res, 401, { error: "Your session has expired. Please sign in again." });
    }
    return send(res, 500, { error: "IB Connect could not save your images. Please try again." });
  }
}
