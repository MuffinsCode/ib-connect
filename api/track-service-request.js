import { adminDb } from "./_lib/firebase-admin.js";
const send=(res,status,body)=>res.status(status).json(body);
const clean=value=>typeof value==="string"?value.trim():"";
export default async function handler(req,res){
  if(req.method!=="POST"){res.setHeader("Allow","POST");return send(res,405,{error:"Method not allowed."});}
  const reference=clean(req.body?.reference).toUpperCase(),email=clean(req.body?.email).toLowerCase();
  if(!/^IC-[A-F0-9]{8}$/.test(reference)||!/^\S+@\S+\.\S+$/.test(email))return send(res,400,{error:"Enter a valid request reference and email address."});
  try{
    const snap=await adminDb.collection("serviceRequests").where("reference","==",reference).limit(1).get();
    if(snap.empty)return send(res,404,{error:"We couldn't find a request with those details."});
    const item=snap.docs[0].data();
    if((item.customerEmail||"").toLowerCase()!==email)return send(res,404,{error:"We couldn't find a request with those details."});
    return send(res,200,{request:{reference:item.reference,status:item.status||"pending",businessName:item.professionalBusinessName||"Professional",category:item.professionalCategory||"",location:item.professionalLocation||"",serviceDate:item.serviceDate||"",serviceDescription:item.serviceDescription||"",updatedAt:item.updatedAt?.toDate?.()?.toISOString()||null}});
  }catch(error){console.error("Request lookup failed:",error);return send(res,500,{error:"We couldn't check your request right now."});}
}