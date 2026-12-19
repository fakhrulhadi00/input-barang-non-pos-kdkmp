// Konfigurasi aplikasi KDKMP Gununghalu
window.addEventListener("message", function(event) {
  console.log("KDKMP MESSAGE DITERIMA:", {
    origin: event.origin,
    data: event.data
  });
});
const GAS_WEB_APP_URL="https://script.google.com/macros/s/AKfycbwWpFxbILZiBLMAdz77nw6IvXjv2mSwxL5tQpbzkxflPBoIkAECmfUCl8h8uRxIhdLf/exec";
const GOOGLE_CLIENT_ID="451214600600-p9i5p7ko5sc8k66tg1niqm0b256p5341.apps.googleusercontent.com";
const $=id=>document.getElementById(id);
let credential="", currentUser=null, pending=false, responseTimer=null, nextAction="";
const rupiah=v=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number.isFinite(v)?v:0);
function message(id,text,type=""){ $(id).textContent=text; $(id).className="message "+type; }
function send(action,fields={}) {
  if(!credential||pending) return;
  $("transportAction").value=action; $("transportCredential").value=credential;
  $("transportNama").value=fields.nama||""; $("transportQuantity").value=fields.quantity||"";
  $("transportHarga").value=fields.harga||""; $("transportEmail").value=fields.email||"";
  $("transportForm").action=GAS_WEB_APP_URL; nextAction=action; pending=true;
  $("transportForm").submit();
  responseTimer=setTimeout(()=>{pending=false;message("authMessage","Server belum memberikan respons. Coba muat ulang dan login kembali.","error");},25000);
}
window.addEventListener("message",event=>{
  if(!event.data||event.data.type!=="KDKMP_API_RESULT") return;
  clearTimeout(responseTimer); pending=false;
  const r=event.data.result||{};
  if(nextAction==="session") handleSession(r);
  else if(nextAction==="register") { message("authMessage",r.message||"Pendaftaran diproses.",r.success?"success":"error"); }
  else if(nextAction==="save") {
    $("submitButton").disabled=false; $("submitButton").textContent="Simpan Data Barang";
    message("message",r.message||"Tidak ada respons.",r.success?"success":"error");
    if(r.success){$("itemForm").reset();$("timestamp").value="Dibuat otomatis saat disimpan";updateTotal();}
  } else if(nextAction==="pending") renderPending(r);
  else if(nextAction==="approve") { message("authMessage",r.message||"",r.success?"success":"error"); send("pending"); }
});
function handleCredentialResponse(response){
  credential=response.credential;
  $("registerArea").classList.add("hidden");
  message("authMessage","Memeriksa akun Google...");
  send("session");
}
function handleSession(r){
  if(!r.success){message("authMessage",r.message||"Login gagal.","error");return;}
  if(!r.registered){$("registerArea").classList.remove("hidden");message("authMessage","Akun belum terdaftar.","");return;}
  if(!r.active){message("authMessage","Akun terdaftar tetapi belum disetujui Admin.","error");return;}
  currentUser=r;
  $("loginCard").classList.add("hidden");$("appCard").classList.remove("hidden");
  $("userIdentity").textContent=r.name+" · "+r.email;
  $("roleBadge").textContent=r.role;
  if(r.role==="Admin"){$("adminPanel").classList.remove("hidden");send("pending");}
}
window.addEventListener("load",()=>{
  const wait=()=>{if(!window.google||!google.accounts){setTimeout(wait,250);return;}
    google.accounts.id.initialize({client_id:GOOGLE_CLIENT_ID,callback:handleCredentialResponse});
    google.accounts.id.renderButton($("googleButton"),{theme:"outline",size:"large",shape:"rectangular",text:"signin_with",width:280});
  }; wait();
});
$("registerButton").addEventListener("click",()=>send("register"));
$("logoutButton").addEventListener("click",()=>{credential="";currentUser=null;$("appCard").classList.add("hidden");$("loginCard").classList.remove("hidden");$("registerArea").classList.add("hidden");message("authMessage","Anda telah keluar.");});
const qty=$("quantity"),price=$("harga");
function updateTotal(){$("total").textContent=rupiah((Number(qty.value)||0)*(Number(price.value)||0));}
qty.addEventListener("input",updateTotal);price.addEventListener("input",updateTotal);
$("itemForm").addEventListener("submit",e=>{
  e.preventDefault(); if(pending)return;
  const nama=$("nama").value.trim(),quantity=Number(qty.value),harga=Number(price.value);
  if(!nama||!Number.isFinite(quantity)||quantity<=0||!Number.isFinite(harga)||harga<0){message("message","Periksa nama barang, quantity, dan harga.","error");return;}
  $("submitButton").disabled=true;$("submitButton").textContent="Mengirim data...";
  message("message","Mengirim data ke database...");
  send("save",{nama,quantity,harga});
});
$("refreshPending").addEventListener("click",()=>send("pending"));
function renderPending(r){
  const box=$("pendingList");box.replaceChildren();
  if(!r.success){box.textContent=r.message||"Gagal memuat daftar.";return;}
  if(!r.users.length){box.textContent="Tidak ada pendaftaran yang menunggu.";return;}
  r.users.forEach(u=>{
    const row=document.createElement("div");row.className="pending-row";
    const label=document.createElement("span");label.textContent=u.name+" · "+u.email;
    const btn=document.createElement("button");btn.className="small-button";btn.type="button";btn.textContent="Setujui";
    btn.addEventListener("click",()=>send("approve",{email:u.email}));
    row.append(label,btn);box.append(row);
  });
}
