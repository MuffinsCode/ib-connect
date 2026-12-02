"use strict";

document.addEventListener("DOMContentLoaded", () => {
  const form=document.getElementById("artisan-admin-form");
  const list=document.getElementById("founder-artisan-list");
  const feedback=document.getElementById("artisan-admin-feedback");
  if(!form||!list)return;

  const keys={added:"ibconnect_artisans",overrides:"ibconnect_artisan_overrides",hidden:"ibconnect_hidden_artisans"};
  const submitButton=form.querySelector('button[type="submit"]');
  const formHeading=form.closest(".card")?.querySelector("h2");
  let editingId=null, editingSource=null;

  const read=key=>{try{const value=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(value)?value:[];}catch{return[];}};
  const write=(key,value)=>localStorage.setItem(key,JSON.stringify(value));
  const all=()=>typeof window.getIBArtisans==="function"?window.getIBArtisans():[];
  const safe=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));

  function setMode(editing){
    if(formHeading)formHeading.textContent=editing?"Edit professional profile":"Add a professional profile";
    if(submitButton)submitButton.textContent=editing?"Save profile changes":"Add professional to directory";
    let cancel=document.getElementById("cancel-profile-edit");
    if(editing&&!cancel){cancel=document.createElement("button");cancel.type="button";cancel.id="cancel-profile-edit";cancel.className="btn btn-light";cancel.textContent="Cancel editing";submitButton?.insertAdjacentElement("afterend",cancel);cancel.addEventListener("click",cancelEdit);}
    else if(!editing)cancel?.remove();
  }
  function cancelEdit(){editingId=null;editingSource=null;form.reset();setMode(false);if(feedback)feedback.textContent="Editing cancelled. No changes were saved.";}

  function render(){
    const items=all();
    list.innerHTML="";
    if(!items.length){list.innerHTML='<tr><td colspan="8">No professional profiles found.</td></tr>';return;}
    items.forEach(item=>{
      const hasReviews=Number(item.reviews)>0;
      const rating=hasReviews?Number(item.rating).toFixed(1)+" / 5 · "+Number(item.reviews)+" reviews":"No reviews yet";
      const row=document.createElement("tr");
      row.innerHTML=`<td><strong>${safe(item.businessName)}</strong></td><td>${safe(item.category)}</td><td>${safe(item.location||"—")}</td><td>${safe(rating)}</td><td>${Number(item.views||0).toLocaleString("en-NG")}</td><td><span class="record-badge">${safe(item.source||"Added")}</span></td><td><span class="status-badge">${item.verified?"Verified":"Pending verification"}</span></td><td><div class="founder-row-actions"><button class="founder-action-btn founder-edit-btn" type="button" data-edit="${safe(item.id)}" data-source="${safe(item.source)}">Edit</button><button class="founder-action-btn founder-remove-btn" type="button" data-remove="${safe(item.id)}" data-source="${safe(item.source)}">Remove</button></div></td>`;
      list.appendChild(row);
    });
    const stat=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=value;};
    stat("founder-total-count",items.length);
    stat("founder-pending-count",items.filter(item=>!item.verified).length);
    stat("founder-verified-count",items.filter(item=>item.verified).length);
  }

  function startEdit(id,source){
    const profile=all().find(item=>String(item.id)===String(id)&&item.source===source);
    if(!profile)return;
    editingId=String(profile.id);editingSource=source;
    for(const field of ["businessName","category","location","phone","price","rating","reviews","views","description"])if(form.elements[field])form.elements[field].value=profile[field]??(["rating","reviews","views"].includes(field)?0:"");
    form.elements.services.value=Array.isArray(profile.services)?profile.services.join(", "):(profile.services||"");
    form.elements.verified.checked=Boolean(profile.verified);
    setMode(true);
    if(feedback)feedback.textContent=`Editing ${profile.businessName} (${source}). Update the details and save.`;
    form.scrollIntoView({behavior:"smooth",block:"center"});
  }

  form.addEventListener("submit",event=>{
    event.preventDefault();
    const data=new FormData(form);
    let phone=String(data.get("phone")||"").replace(/\D/g,"");
    if(phone.startsWith("0"))phone="234"+phone.slice(1);
    if(!phone.startsWith("234")||phone.length<13||phone.length>14){if(feedback)feedback.textContent="Enter a valid Nigerian WhatsApp number, e.g. 2348012345678.";return;}
    const rating=Number(data.get("rating")||0),reviews=Number(data.get("reviews")||0),views=Number(data.get("views")||0);
    if(!Number.isFinite(rating)||rating<0||rating>5||!Number.isInteger(reviews)||reviews<0||!Number.isInteger(views)||views<0){if(feedback)feedback.textContent="Enter a rating between 0 and 5, and whole-number counts for reviews and views.";return;}
    if((reviews===0&&rating!==0)||(reviews>0&&rating===0)){if(feedback)feedback.textContent="A rating and review count must go together. Use 0 for both when there are no genuine reviews yet.";return;}
    const profileData={businessName:String(data.get("businessName")||"").trim(),category:String(data.get("category")||"").trim(),location:String(data.get("location")||"").trim(),phone,price:Number(data.get("price")||0),rating,reviews,views,verified:data.get("verified")==="on",description:String(data.get("description")||"").trim(),services:String(data.get("services")||"").split(",").map(v=>v.trim()).filter(Boolean)};
    if(editingId!==null){
      const key=editingSource==="Default"?keys.overrides:keys.added;
      const items=read(key),index=items.findIndex(item=>String(item.id)===editingId);
      if(editingSource==="Default"){
        const baseProfile=(window.IB_ARTISANS_BASE||[]).find(item=>String(item.id)===editingId);
        if(!baseProfile){if(feedback)feedback.textContent="Original profile not found. Refresh and try again.";return;}
        const overrides=read(keys.overrides),overrideIndex=overrides.findIndex(item=>String(item.id)===editingId);
        const updated={...baseProfile,...(overrideIndex>=0?overrides[overrideIndex]:{}),...profileData,id:editingId};
        if(overrideIndex>=0)overrides[overrideIndex]=updated;else overrides.push(updated);
        write(keys.overrides,overrides);
      }else{
        if(index<0){if(feedback)feedback.textContent="Profile not found. Refresh and try again.";return;}
        items[index]={...items[index],...profileData};write(key,items);
      }
      const name=profileData.businessName;cancelEdit();if(feedback)feedback.textContent=`Changes to ${name} have been saved.`;
    }else{
      const items=read(keys.added);items.unshift({id:"admin-"+Date.now(),...profileData});write(keys.added,items);form.reset();if(feedback)feedback.textContent="Profile added to this browser's directory.";
    }
    render();
  });

  list.addEventListener("click",event=>{
    const edit=event.target.closest("[data-edit]");
    if(edit){startEdit(edit.dataset.edit,edit.dataset.source);return;}
    const remove=event.target.closest("[data-remove]");
    if(!remove||!confirm("Remove this professional profile from the local demo directory?"))return;
    const id=String(remove.dataset.remove),source=remove.dataset.source;
    if(source==="Default"){const hidden=read(keys.hidden);if(!hidden.includes(id))hidden.push(id);write(keys.hidden,hidden);}
    else write(keys.added,read(keys.added).filter(item=>String(item.id)!==id));
    if(editingId===id)cancelEdit();
    render();if(feedback)feedback.textContent="Professional profile removed from the local directory.";
  });
  render();
});
