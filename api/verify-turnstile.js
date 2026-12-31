import { verifyTurnstile } from "./_lib/turnstile.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const token = req.body?.token;
  const remoteIp = req.headers["x-forwarded-for"]?.split(",")[0]?.trim();
  const valid = await verifyTurnstile(token, remoteIp);

  if (!valid) {
    return res.status(400).json({ success: false, error: "Please complete the security check and try again." });
  }

  return res.status(200).json({ success: true });
}
