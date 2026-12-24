const form=document.getElementById("track-form"),message=document.getElementById("track-message"),result=document.getElementById("track-result");
form?.addEventListener("submit",async event=>{
 event.preventDefault();if(!form.reportValidity())return;
 const button=form.querySelector("button[type=submit]"),label=button.textContent;button.disabled=true;button.textContent="Checking…";message.textContent="";result.hidden=true;result.replaceChildren();
 try{
  const values=new FormData(form),response=await fetch("/api/track-service-request",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({reference:values.get("reference"),email:values.get("email")})});
  const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"Unable to find this request.");
  const item=data.request,heading=document.createElement("h2");heading.textContent="Request "+item.reference;
  const status=document.createElement("span");status.className="track-status "+item.status;status.textContent=item.status;
  const business=document.createElement("p");business.textContent="Professional: "+item.businessName;
  const date=document.createElement("p");date.textContent="Requested date: "+(item.serviceDate||"Not specified");
  const details=document.createElement("p");details.textContent="Your request: "+item.serviceDescription;
  const note=document.createElement("p");note.className="track-muted";note.textContent=item.status==="pending"?"Your request is waiting for the professional to review it.":item.status==="accepted"?"Your request has been accepted. The professional may contact you to discuss the next steps.":"Your request was declined. You can contact another professional through IB Connect.";
  result.append(heading,status,business,date,details,note);result.hidden=false;
 }catch(error){message.textContent=error.message;message.className="is-error";}
 finally{button.disabled=false;button.textContent=label;}
});