(function(){
"use strict";
function el(tag,text,cls){const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n}
function button(text,fn){const b=el("button",text,"ghost-btn");b.type="button";b.onclick=fn;return b}
async function encode(file){
  if(!file||!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>15*1024*1024)throw Error("Choose a JPEG, PNG or WebP image under 15 MB.");
  const url=URL.createObjectURL(file);try{
    const img=new Image();img.src=url;await img.decode();
    const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
    if(!ctx||!img.width||!img.height)throw Error("Could not read screenshot.");
    let scale=Math.min(1,1800/Math.max(img.width,img.height));
    for(let i=0;i<5;i++){canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);const data=canvas.toDataURL("image/jpeg",0.85-i*0.08).split(",")[1];if(data&&data.length<=1398100)return data;scale*=0.8;}
    throw Error("Screenshot is too large.");
  }finally{URL.revokeObjectURL(url)}
}
window.WayneSupportEvidence=function(root,api,admin){
  let id="",seq=0;const title=el("h4","Screenshot evidence"),list=el("div"),status=el("p");status.setAttribute("role","status");status.style.overflowWrap="anywhere";
  root.append(title,button("Refresh screenshots",()=>refresh()),list,status);
  let input,upload;
  if(!admin){const note=el("p","Only upload screenshots relevant to your case. Hide passwords, verification codes, payment card numbers and other private information.");input=el("input");input.type="file";input.accept="image/jpeg,image/png,image/webp";input.setAttribute("aria-label","Choose screenshot evidence");input.style.maxWidth="100%";upload=button("Upload screenshot",async()=>{const current=id;if(!current||!input.files[0]){status.textContent="Choose a screenshot first.";return}upload.disabled=true;try{const image=await encode(input.files[0]);if(current!==id)return;await api(path(current),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({image})});if(current===id){input.value="";status.textContent="Screenshot uploaded.";await refresh();}}catch(e){if(current===id)status.textContent=e.message;}finally{upload.disabled=false}});root.append(note,input,upload);}
  function path(ticket){return "/api/support/"+(admin?"admin/":"")+encodeURIComponent(ticket)+"/evidence"}
  async function refresh(){const current=id,request=++seq;if(!current)return;try{const data=await api(path(current));if(current!==id||request!==seq)return;list.replaceChildren();if(!data.items?.length)list.append(el("p","No screenshots attached."));for(const item of data.items||[]){const card=el("div");card.style.margin="10px 0";const open=button("View screenshot · "+new Date(item.createdAt).toLocaleString(),async()=>{if(card.querySelector("img")){card.querySelector("img").remove();return}open.disabled=true;try{const data=await api(path(current)+"/"+encodeURIComponent(item._id));if(id!==current||!card.isConnected)return;const image=el("img");image.alt="Customer support screenshot";image.style.cssText="display:block;max-width:100%;height:auto;margin-top:8px;border-radius:8px";image.src="data:image/jpeg;base64,"+data.image;card.append(image)}catch(e){if(id===current)status.textContent=e.message}finally{open.disabled=false}});card.append(open);list.append(card)}}catch(e){if(current===id&&request===seq)status.textContent=e.message}}
  return {select(next){next=String(next);if(next!==id){id=next;list.replaceChildren();status.textContent="";if(input)input.value="";refresh()}},refresh};
};
})();