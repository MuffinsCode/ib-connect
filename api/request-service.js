import { randomUUID } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "./_lib/firebase-admin.js";
const send=(res,status,body)=>res.status(status).json(body);
const clean=value=>typeof value==="string"?value.trim():"";
async function notifyCustomer(email,subject,message,baseUrl){
  if(!process.env.RESEND_API_KEY||!process.env.RESEND_FROM_EMAIL)return false;
  const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+process.env.RESEND_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({from:process.env.RESEND_FROM_EMAIL,to:[email],subject,text:message})});
  if(!response.ok)console.error("Customer email delivery failed:",await response.text());
  return response.ok;
}
export default async function handler(req,res){
  if(req.method!=="POST"){res.setHeader("Allow","POST");return send(res,405,{error:"Method not allowed."});}
  const {professionalId,customerName,customerPhone,customerEmail,serviceDate,serviceDescription}=req.body||{};
  const name=clean(customerName),phone=clean(customerPhone).replace(/[\s()-]/g,""),email=clean(customerEmail).toLowerCase(),description=clean(serviceDescription);
  if(typeof professionalId!=="string"||!/^[A-Za-z0-9_-]{10,150}$/.test(professionalId)||name.length<2||name.length>100||!/^\+?[0-9]{10,15}$/.test(phone)||!/^\S+@\S+\.\S+$/.test(email)||email.length>254||!/^\d{4}-\d{2}-\d{2}$/.test(clean(serviceDate))||!description||description.length>2000)return send(res,400,{error:"Please check your name, phone, email, requested date and service details."});
  const date=new Date(serviceDate+"T00:00:00.000Z");
  if(Number.isNaN(date.getTime())||date.toISOString().slice(0,10)!==serviceDate||date<new Date(new Date().toISOString().slice(0,10)+"T00:00:00.000Z"))return send(res,400,{error:"Please choose today or a future service date."});
  try{
    const profileSnap=await adminDb.collection("professionals").doc(professionalId).get();
    if(!profileSnap.exists)return send(res,404,{error:"This professional could not be found."});
    const professional=profileSnap.data();
    if(professional.verificationStatus!=="approved"||professional.accountStatus!=="active")return send(res,403,{error:"This professional is not currently accepting requests."});
    const id=randomUUID().replace(/-/g,""),reference="IC-"+id.slice(0,8).toUpperCase();
    await adminDb.collection("serviceRequests").doc(id).create({reference,professionalId,professionalBusinessName:clean(professional.businessName)||"Professional",professionalCategory:clean(professional.category),professionalLocation:clean(professional.location),customerName:name,customerPhone:phone,customerEmail:email,serviceDate,serviceDescription:description,status:"pending",createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()});
    const baseUrl=process.env.PUBLIC_APP_URL || ("https://" + String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0]);
    const emailSent=await notifyCustomer(email,"IB Connect request received · "+reference,`Hello ${name},\n\nYour service request for ${professional.businessName||"this professional"} has been received. Its current status is PENDING.\n\nReference: ${reference}\nTrack your request: ${baseUrl}/pages/track-request.html\n\nIB Connect`,baseUrl).catch(error=>{console.error("Request confirmation email failed:",error);return false;});
    return send(res,201,{success:true,reference,emailSent,message:"Your service request has been sent successfully."});
  }catch(error){console.error("Service request submission failed:",error);return send(res,500,{error:"We couldn't send your request right now. Please try again."});}
}