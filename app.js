// KDKMP Gununghalu - Multi item input and print
window.addEventListener("message", function(event) {
  console.log("KDKMP MESSAGE DITERIMA:", {origin:event.origin,data:event.data});
});
const GAS_WEB_APP_URL="https://script.google.com/macros/s/AKfycbwWpFxbILZiBLMAdz77nw6IvXjv2mSwxL5tQpbzkxflPBoIkAECmfUCl8h8uRxIhdLf/exec";
const GOOGLE_CLIENT_ID="451214600600-p9i5p7ko5sc8k66tg1niqm0b256p5341.apps.googleusercontent.com";
const $=id=>document.getElementById(id);
let credential="", currentUser=null, pending=false, responseTimer=null, nextAction="", lastReceipt=null;
const rupiah=v=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number.isFinite(v)?v:0);
function message(id,text,type=""){ $(id).textContent=text; $(id).className="message "+type; }

function send(action,fields={}) {
  if(!credential||pending) return;
  $("transportAction").value=action;
  $("transportCredential").value=credential;
  $("transportEmail").value=fields.email||"";
  $("transportItems").value=fields.items ? JSON.stringify(fields.items) : "";
  $("transportForm").action=GAS_WEB_APP_URL;
  nextAction=action; pending=true;
  $("transportForm").submit();
  responseTimer=setTimeout(()=>{
    pending=false;
    message("authMessage","Server belum memberikan respons. Coba muat ulang dan login kembali.","error");
    const submit=$("submitButton"); if(submit){submit.disabled=false;submit.textContent="Simpan & Siapkan Cetak";}
  },25000);
}

window.addEventListener("message",event=>{
  if(!event.data||event.data.type!=="KDKMP_API_RESULT") return;
  clearTimeout(responseTimer); pending=false;
  const r=event.data.result||{};
  if(nextAction==="session") handleSession(r);
  else if(nextAction==="register") message("authMessage",r.message||"Pendaftaran diproses.",r.success?"success":"error");
  else if(nextAction==="save") {
    $("submitButton").disabled=false; $("submitButton").textContent="Simpan & Siapkan Cetak";
    if(r.success) {
      lastReceipt=r;
      $("printButton").disabled=false;
      message("message",r.message+" Dokumen siap dicetak.", "success");
      renderReceipt(r);
      resetItems();
    } else message("message",r.message||"Penyimpanan gagal.", "error");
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
$("logoutButton").addEventListener("click",()=>{
  credential="";currentUser=null;lastReceipt=null;
  $("appCard").classList.add("hidden");$("loginCard").classList.remove("hidden");
  $("registerArea").classList.add("hidden");$("printButton").disabled=true;
  message("authMessage","Anda telah keluar.");
});

let itemCounter=0;
function addItem(data={}) {
  itemCounter++;
  const id=itemCounter;
  const row=document.createElement("section");
  row.className="item-row"; row.dataset.itemId=id;
  row.innerHTML=`
    <div class="item-row-head"><strong>Barang <span class="row-number"></span></strong>
      <button type="button" class="remove-button" aria-label="Hapus barang">Hapus</button></div>
    <div class="field"><label>Nama Barang <b>*</b></label><input class="item-name" type="text" maxlength="150" placeholder="Contoh: Beras SPHP 5 Kg" required autocomplete="off"></div>
    <div class="grid">
      <div class="field"><label>Quantity <b>*</b></label><input class="item-qty" type="number" min="0.01" step="any" placeholder="0" required></div>
      <div class="field"><label>Harga Satuan (Rp) <b>*</b></label><input class="item-price" type="number" min="0" step="1" placeholder="0" required></div>
    </div>
    <div class="item-subtotal"><span>Subtotal</span><strong>Rp0</strong></div>`;
  row.querySelector(".item-name").value=data.nama||"";
  row.querySelector(".item-qty").value=data.quantity??"";
  row.querySelector(".item-price").value=data.harga??"";
  row.querySelectorAll("input").forEach(input=>input.addEventListener("input",updateTotal));
  row.querySelector(".remove-button").addEventListener("click",()=>{
    if($("itemsList").children.length===1){message("message","Minimal harus ada satu baris barang.","error");return;}
    row.remove(); renumberItems(); updateTotal();
  });
  $("itemsList").append(row); renumberItems(); updateTotal();
}
function renumberItems(){
  [...$("itemsList").children].forEach((row,i)=>{
    row.querySelector(".row-number").textContent=i+1;
    row.querySelector(".remove-button").disabled=$("itemsList").children.length===1;
  });
}
function collectItems(){
  return [...$("itemsList").querySelectorAll(".item-row")].map(row=>({
    nama:row.querySelector(".item-name").value.trim(),
    quantity:Number(row.querySelector(".item-qty").value),
    harga:Number(row.querySelector(".item-price").value)
  }));
}
function updateTotal(){
  let total=0;
  [...$("itemsList").querySelectorAll(".item-row")].forEach(row=>{
    const q=Number(row.querySelector(".item-qty").value)||0;
    const p=Number(row.querySelector(".item-price").value)||0;
    const subtotal=q*p; total+=subtotal;
    row.querySelector(".item-subtotal strong").textContent=rupiah(subtotal);
  });
  $("total").textContent=rupiah(total);
  $("itemCount").textContent=$("itemsList").children.length+" barang";
}
function resetItems(){
  $("itemsList").replaceChildren(); addItem(); message("message","Data tersimpan. Form siap untuk transaksi berikutnya.","success");
}
$("addItemButton").addEventListener("click",()=>addItem());
$("itemForm").addEventListener("submit",e=>{
  e.preventDefault(); if(pending)return;
  const items=collectItems();
  for(let i=0;i<items.length;i++){
    const x=items[i];
    if(!x.nama||!Number.isFinite(x.quantity)||x.quantity<=0||!Number.isFinite(x.harga)||x.harga<0){
      message("message","Periksa nama barang, quantity, dan harga pada baris "+(i+1)+".","error");return;
    }
  }
  $("submitButton").disabled=true;$("submitButton").textContent="Menyimpan...";
  message("message","Mengirim "+items.length+" barang ke database...");
  send("save",{items});
});
$("printButton").addEventListener("click",()=>{if(lastReceipt)printReceipt(lastReceipt);});
$("refreshPending").addEventListener("click",()=>send("pending"));

function renderReceipt(r){ printReceipt(r); }
function printReceipt(r){
  const date=new Date(r.timestamp||Date.now());
  const dateText=new Intl.DateTimeFormat("id-ID",{dateStyle:"long",timeStyle:"short"}).format(date);
  const rows=(r.items||[]).map((x,i)=>`<tr><td>${i+1}</td><td>${escapeHtml(x.nama)}</td><td class="num">${x.quantity}</td><td class="num">${rupiah(x.harga)}</td><td class="num">${rupiah(x.total)}</td></tr>`).join("");
  const html=`<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Dokumen ${escapeHtml(r.transactionId||"KDKMP")}</title>
  <style>
  @page{size:A4;margin:16mm}*{box-sizing:border-box}body{font:12px Arial,sans-serif;color:#172033}
  .head{text-align:center;border-bottom:2px solid #14532d;padding-bottom:12px;margin-bottom:18px}
  h1{font-size:18px;margin:0 0 5px;color:#14532d}.head p{margin:3px 0;color:#475569}
  .meta{display:flex;justify-content:space-between;gap:20px;margin:14px 0 18px}.meta div{line-height:1.7}
  table{width:100%;border-collapse:collapse}th,td{border:1px solid #cbd5e1;padding:8px}th{background:#ecfdf5;text-align:left}
  .num{text-align:right;white-space:nowrap}.grand{margin:16px 0 0 auto;width:45%;display:flex;justify-content:space-between;font-weight:bold;font-size:14px;border-top:2px solid #14532d;padding-top:10px}
  .sign{display:flex;justify-content:space-between;margin-top:55px;text-align:center}.sign div{width:180px}.sign span{display:block;margin-top:65px;border-top:1px solid #64748b;padding-top:6px}
  .note{margin-top:24px;color:#64748b;font-size:10px}@media print{button{display:none}}
  </style></head><body>
  <header class="head"><h1>KDKMP GUNUNGHALU</h1><p>BUKTI PENCATATAN BARANG NON-POS</p></header>
  <div class="meta"><div><b>Nomor Transaksi:</b><br>${escapeHtml(r.transactionId||"-")}<br><b>Tanggal:</b><br>${escapeHtml(dateText)}</div>
  <div><b>Diinput oleh:</b><br>${escapeHtml(r.userName||currentUser?.name||"-")}<br><b>Email:</b><br>${escapeHtml(r.userEmail||currentUser?.email||"-")}</div></div>
  <table><thead><tr><th style="width:35px">No.</th><th>Nama Barang</th><th class="num">Qty</th><th class="num">Harga Satuan</th><th class="num">Subtotal</th></tr></thead><tbody>${rows}</tbody></table>
  <div class="grand"><span>TOTAL</span><span>${rupiah(r.grandTotal||0)}</span></div>
  <div class="sign"><div>Petugas,<span>(_____________________)</span></div><div>Pemeriksa,<span>(_____________________)</span></div></div>
  <p class="note">Dokumen ini dicetak dari aplikasi Input Barang Non-POS KDKMP Gununghalu.</p>
  <script>window.onload=()=>{window.focus();window.print();};<\/script></body></html>`;
  const win=window.open("","_blank");
  if(!win){message("message","Izinkan pop-up browser untuk membuka halaman cetak.","error");return;}
  win.document.open();win.document.write(html);win.document.close();
}
function escapeHtml(value){
  return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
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
addItem();
