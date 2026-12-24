import { createHash } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb } from "./_lib/firebase-admin.js";
const EVENTS = { profile_view:"profileViews", whatsapp_click:"whatsappClicks", phone_click:"phoneClicks", booking_form_open:"bookingFormOpens" };
const sha = value => createHash("sha256").update(value).digest("hex");
const send = (res,status,body) => res.status(status).json(body);
export default async function handler(req,res) {
  if(req.method!=="POST"){res.setHeader("Allow","POST");return send(res,405,{error:"Method not allowed."});}
  const {professionalId,eventId,eventType,visitorId}=req.body||{};
  if(typeof professionalId!=="string"||!/^[A-Za-z0-9_-]{10,150}$/.test(professionalId)||typeof eventId!=="string"||!/^[A-Za-z0-9_-]{20,100}$/.test(eventId)||!Object.hasOwn(EVENTS,eventType)||(eventType==="profile_view"&&(typeof visitorId!=="string"||!/^[A-Za-z0-9_-]{20,100}$/.test(visitorId)))) return send(res,400,{error:"Invalid professional activity event."});
  try {
    const profileRef=adminDb.collection("professionals").doc(professionalId);
    const eventRef=adminDb.collection("activityLogs").doc(sha(`${professionalId}:${eventType}:${eventId}`));
    const ip=String(req.headers["x-forwarded-for"]||req.headers["x-real-ip"]||"unknown").split(",")[0].trim();
    const minute=Math.floor(Date.now()/60000);
    const rateRef=adminDb.collection("analyticsRateLimits").doc(sha(`${ip}:${minute}`));
    const date=new Date().toISOString().slice(0,10);
    const dailyRef=adminDb.collection("professionalAnalyticsDaily").doc(`${professionalId}_${date}`);
    const now=Date.now();
    const visitorRef=eventType==="profile_view"?adminDb.collection("profileViewVisitors").doc(sha(`${professionalId}:${visitorId}`)):null;
    const result=await adminDb.runTransaction(async tx=>{
      const reads=[tx.get(profileRef),tx.get(eventRef),tx.get(rateRef)];
      if(visitorRef)reads.push(tx.get(visitorRef));
      const snaps=await Promise.all(reads);
      const [profileSnap,eventSnap,rateSnap,visitorSnap]=snaps;
      if(!profileSnap.exists)return {error:"not_found"};
      const profile=profileSnap.data();
      if(profile.verificationStatus!=="approved"||profile.accountStatus!=="active")return {error:"not_public"};
      if(eventSnap.exists)return {counted:false};
      if(visitorSnap?.exists){
        const last=visitorSnap.data().lastViewedAt?.toMillis?.()||0;
        if(now-last<24*60*60*1000)return {counted:false,deduplicated:true};
      }
      const count=Number(rateSnap.exists?rateSnap.data().count:0);
      if(count>=30)return {error:"rate_limited"};
      tx.create(eventRef,{professionalId,eventType,visitorHash:eventType==="profile_view"?sha(visitorId):sha(`${ip}:${date}`),createdAt:FieldValue.serverTimestamp(),expiresAt:Timestamp.fromMillis(now+30*86400000)});
      tx.set(rateRef,{count:count+1,expiresAt:Timestamp.fromMillis(now+2*3600000)},{merge:true});
      tx.set(dailyRef,{professionalId,date,[EVENTS[eventType]]:FieldValue.increment(1)},{merge:true});
      tx.update(profileRef,{[EVENTS[eventType]]:FieldValue.increment(1),analyticsUpdatedAt:FieldValue.serverTimestamp()});
      if(visitorRef)tx.set(visitorRef,{professionalId,visitorHash:sha(visitorId),lastViewedAt:Timestamp.fromMillis(now),expiresAt:Timestamp.fromMillis(now+30*86400000)},{merge:true});
      return {counted:true};
    });
    if(result.error==="not_found")return send(res,404,{error:"Professional profile not found."});
    if(result.error==="not_public")return send(res,403,{error:"This professional profile is not public."});
    if(result.error==="rate_limited")return send(res,429,{error:"Please try again later."});
    return send(res,200,result);
  } catch(error){console.error("Activity tracking failed:",error);return send(res,500,{error:"Activity could not be recorded."});}
}