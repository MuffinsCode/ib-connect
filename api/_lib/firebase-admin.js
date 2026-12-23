import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
function loadServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT_KEY is not configured.");
  const account = JSON.parse(raw);
  if (!account.project_id || !account.client_email || !account.private_key) throw new Error("Firebase service account JSON is incomplete.");
  account.private_key = account.private_key.replace(/\\n/g, "\n");
  return account;
}
const account = loadServiceAccount();
const app = getApps().length ? getApps()[0] : initializeApp({ credential: cert(account), projectId: account.project_id });
export const adminAuth = getAuth(app);
export const adminDb = getFirestore(app);
