import { createHash } from "node:crypto";

const PROJECT_ID = "ib-connect-ae936";
const CLOUD_NAME = "kqwy7v2f";
const VALID_SLOTS = new Set(["profileImage", "coverImage", "galleryImages"]);

function send(res, status, body) {
  res.status(status).json(body);
}

function firestoreImagePublicId(imageValue) {
  return imageValue?.mapValue?.fields?.publicId?.stringValue || null;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return send(res, 405, { error: "Method not allowed." });
  }

  const apiKey = process.env.FIREBASE_WEB_API_KEY || process.env.VITE_FIREBASE_API_KEY;
  const cloudinaryApiKey = process.env.CLOUDINARY_API_KEY;
  const cloudinaryApiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!apiKey || !cloudinaryApiKey || !cloudinaryApiSecret) {
    console.error("Image deletion endpoint is missing required environment variables.");
    return send(res, 500, { error: "Image deletion is not configured yet." });
  }

  const authHeader = req.headers.authorization || "";
  const tokenMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!tokenMatch) return send(res, 401, { error: "Please sign in again." });

  const { publicId, slot } = req.body || {};
  if (
    typeof publicId !== "string" ||
    publicId.length < 1 ||
    publicId.length > 255 ||
    !VALID_SLOTS.has(slot)
  ) {
    return send(res, 400, { error: "A valid image and image location are required." });
  }

  const idToken = tokenMatch[1];

  try {
    const identityResponse = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken })
      }
    );
    const identity = await identityResponse.json().catch(() => ({}));
    const verifiedUser = identityResponse.ok ? identity.users?.[0] : null;
    if (!verifiedUser?.localId) {
      return send(res, 401, { error: "Your session is invalid. Please sign in again." });
    }

    const uid = verifiedUser.localId;
    const documentUrl =
      `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/professionals/${encodeURIComponent(uid)}`;
    const documentResponse = await fetch(documentUrl, {
      headers: { Authorization: `Bearer ${idToken}` }
    });
    const document = await documentResponse.json().catch(() => ({}));

    if (!documentResponse.ok) {
      return send(res, documentResponse.status === 404 ? 404 : 403, {
        error: "Your approved professional profile could not be accessed. Check your account status and try again."
      });
    }

    const fields = document.fields || {};
    if (
      fields.verificationStatus?.stringValue !== "approved" ||
      fields.accountStatus?.stringValue !== "active"
    ) {
      return send(res, 403, { error: "Only active, approved professionals can delete profile images." });
    }

    const imageField = fields[slot];
    const currentPublicIds = slot === "galleryImages"
      ? (imageField?.arrayValue?.values || []).map(firestoreImagePublicId)
      : [firestoreImagePublicId(imageField)];

    if (!currentPublicIds.includes(publicId)) {
      return send(res, 403, { error: "That image is not attached to your professional profile." });
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const signatureParams = `invalidate=true&public_id=${publicId}&timestamp=${timestamp}`;
    const signature = createHash("sha1")
      .update(signatureParams + cloudinaryApiSecret)
      .digest("hex");

    const cloudinaryBody = new URLSearchParams({
      public_id: publicId,
      timestamp: String(timestamp),
      invalidate: "true",
      api_key: cloudinaryApiKey,
      signature
    });

    const cloudinaryResponse = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/destroy`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: cloudinaryBody
      }
    );
    const cloudinaryResult = await cloudinaryResponse.json().catch(() => ({}));

    if (!cloudinaryResponse.ok || !["ok", "not found"].includes(cloudinaryResult.result)) {
      console.error("Cloudinary deletion was not confirmed:", cloudinaryResult.error?.message || cloudinaryResult.result);
      return send(res, 502, { error: "Cloudinary could not confirm deletion. Your IB Connect profile was not changed." });
    }

    const updatedFields = {};
    if (slot === "galleryImages") {
      const remaining = (imageField?.arrayValue?.values || []).filter(
        (item) => firestoreImagePublicId(item) !== publicId
      );
      updatedFields.galleryImages = { arrayValue: { values: remaining } };
    } else {
      updatedFields[slot] = { nullValue: null };
    }

    const commitResponse = await fetch(
      `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents:commit`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          writes: [{
            update: { name: document.name, fields: updatedFields },
            updateMask: { fieldPaths: [slot] },
            updateTransforms: [{
              fieldPath: "updatedAt",
              setToServerValue: "REQUEST_TIME"
            }],
            currentDocument: { updateTime: document.updateTime }
          }]
        })
      }
    );

    if (!commitResponse.ok) {
      const commitError = await commitResponse.json().catch(() => ({}));
      console.error("Cloudinary image was deleted, but Firestore cleanup failed:", commitError.error?.message);
      return send(res, 500, {
        error: "The Cloudinary file was deleted, but your profile could not be updated. Please contact support before retrying."
      });
    }

    return send(res, 200, { deleted: true, publicId });
  } catch (error) {
    console.error("Professional image deletion failed:", error);
    return send(res, 500, { error: "The image could not be deleted. Please try again." });
  }
}
