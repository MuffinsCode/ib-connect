import { adminAuth,adminDb } from "./_lib/firebase-admin.js";
const send=(res,status,body)=>res.status(status).json(body);
async function sendStatusEmail(request,status,baseUrl){
  if(!request.customerEmail||!process.env.RESEND_API_KEY||!process.env.RESEND_FROM_EMAIL)return false;
  const label=status==="accepted"?"accepted":"declined";
  const subject=`Your IB Connect service request ${label} · ${request.reference}`;
  const text=`Hello ${request.customerName||"there"},\n\nYour service request to ${request.professionalBusinessName||"the professional"} has been ${label}.\n\nReference: ${request.reference}\nRequested date: ${request.serviceDate}\n\n${status==="accepted"?"The professional may contact you to discuss the next steps.":"You can submit a request to another professional on IB Connect."}\n\nTrack your request: ${baseUrl}/pages/track-request.html\n\nIB Connect`;
  const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+process.env.RESEND_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({from:process.env.RESEND_FROM_EMAIL,to:[request.customerEmail],subject,text})});
  if(!response.ok)console.error("Request status email failed:",await response.text());
  return response.ok;
}
export default async function handler(req,res){
  if(req.method!=="PATCH"){res.setHeader("Allow","PATCH");return send(res,405,{error:"Method not allowed."});}
  const token=String(req.headers.authorization||"").match(/^Bearer\s+(.+)$/i)?.[1];
  if(!token)return send(res,401,{error:"Please sign in again."});
  const {requestId,status}=req.body||{};
  if(typeof requestId!=="string"||!/^[a-f0-9]{32}$/.test(requestId)||!["accepted","declined"].includes(status))return send(res,400,{error:"Invalid request update."});
  try{
    const decoded=await adminAuth.verifyIdToken(token),ref=adminDb.collection("serviceRequests").doc(requestId);
    const result=await adminDb.runTransaction(async tx=>{
      const [profile,request]=await Promise.all([tx.get(adminDb.collection("professionals").doc(decoded.uid)),tx.get(ref)]);
      if(!profile.exists||profile.data().verificationStatus!=="approved"||profile.data().accountStatus!=="active")return {result:"forbidden"};
      if(!request.exists||request.data().professionalId!==decoded.uid)return {result:"not_found"};
      if(request.data().status!=="pending")return {result:"already_updated"};
      tx.update(ref,{status,updatedAt:new Date()});return {result:"updated",request:request.data()};
    });
    if(result.result==="forbidden")return send(res,403,{error:"An approved professional account is required."});
    if(result.result==="not_found")return send(res,404,{error:"Service request not found."});
    if(result.result==="already_updated")return send(res,409,{error:"This request has already been updated."});
    const baseUrl=process.env.PUBLIC_APP_URL || ("https://" + String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0]);
    const emailSent=await sendStatusEmail(result.request,status,baseUrl).catch(error=>{console.error("Status notification failed:",error);return false;});
    return send(res,200,{success:true,status,emailSent});
  }catch(error){console.error("Updating service request failed:",error);return send(res,401,{error:"Your session could not be verified."});}
}