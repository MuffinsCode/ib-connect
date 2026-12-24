export async function sendIBConnectEmail({to,subject,text}) {
  if (!to || !process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL) return false;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + process.env.RESEND_API_KEY,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: process.env.RESEND_FROM_EMAIL,
      to: [to],
      subject,
      text
    })
  });
  if (!response.ok) {
    console.error("IB Connect email delivery failed:", await response.text());
  }
  return response.ok;
}

export function getPublicAppUrl(req) {
  return process.env.PUBLIC_APP_URL ||
    ("https://" + String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0]);
}
