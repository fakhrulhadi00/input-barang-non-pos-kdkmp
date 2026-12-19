// KDKMP Gununghalu - Multi item input and print
// Diagnostik komunikasi respons Google Apps Script.
window.addEventListener("message", function(event) {
  if (event.data && event.data.type === "KDKMP_API_RESULT") {
    console.info("KDKMP: respons Apps Script diterima", {
      origin: event.origin,
      requestId: event.data.requestId || null,
      success: !!(event.data.result && event.data.result.success)
    });
  } else {
    console.debug("KDKMP: pesan lintas-window lain", {origin:event.origin, data:event.data});
  }
});
const GAS_WEB_APP_URL="https://script.google.com/macros/s/AKfycbwWpFxbILZiBLMAdz77nw6IvXjv2mSwxL5tQpbzkxflPBoIkAECmfUCl8h8uRxIhdLf/exec";
const GOOGLE_CLIENT_ID="451214600600-p9i5p7ko5sc8k66tg1niqm0b256p5341.apps.googleusercontent.com";
const $=id=>document.getElementById(id);
let credential="", currentUser=null, pending=false, responseTimer=null, nextAction="", lastReceipt=null, activeRequestId="";
const rupiah=v=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number.isFinite(v)?v:0);
function message(id,text,type=""){ $(id).textContent=text; $(id).className="message "+type; }

function send(action,fields={}) {
  if(!credential||pending) return;
  $("transportAction").value=action;
  $("transportCredential").value=credential;
  $("transportEmail").value=fields.email||"";
  $("transportItems").value=fields.items ? JSON.stringify(fields.items) : "";
  activeRequestId = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())+"-"+Math.random().toString(16).slice(2));
  $("transportRequestId").value=activeRequestId;
  $("transportForm").action=GAS_WEB_APP_URL;
  nextAction=action; pending=true;
  console.info("KDKMP: mengirim permintaan ke Apps Script", {action, requestId:activeRequestId});
  $("transportForm").submit();
  responseTimer=setTimeout(()=>{
    pending=false;
    console.error("KDKMP: timeout menunggu respons Apps Script", {action, requestId:activeRequestId});
    message(action==="session"||action==="register" ? "authMessage" : "message",
      "Permintaan sudah dikirim, tetapi browser belum menerima balasan Apps Script. Periksa eksekusi Web App dan deployment URL.", "error");
    const submit=$("submitButton"); if(submit){submit.disabled=false;submit.textContent="Simpan & Siapkan Cetak";}
  },45000);
}

window.addEventListener("message",event=>{
  if(!event.data||event.data.type!=="KDKMP_API_RESULT") return;
  if (event.data.requestId && activeRequestId && event.data.requestId !== activeRequestId) {
    console.warn("KDKMP: mengabaikan respons dengan requestId berbeda", event.data.requestId);
    return;
  }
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
  $("gasResponse").addEventListener("load", () => {
    console.info("KDKMP: iframe respons selesai memuat; menunggu pesan KDKMP_API_RESULT.", {url: $("gasResponse").src || "(src tidak tersedia)"});
  });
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
  const width=Number($("printWidth").value)||80;
  const contentWidth=width===58?"48mm":"72mm";
  const date=new Date(r.timestamp||Date.now());
  const dateText=new Intl.DateTimeFormat("id-ID",{dateStyle:"short",timeStyle:"short"}).format(date);
  const rows=(r.items||[]).map((x,i)=>`
    <section class="item">
      <div class="item-name">${i+1}. ${escapeHtml(x.nama)}</div>
      <div class="item-detail"><span>${x.quantity} x ${rupiah(x.harga)}</span><b>${rupiah(x.total)}</b></div>
    </section>`).join("");
  const html=`<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Struk ${escapeHtml(r.transactionId||"KDKMP")}</title>
  <style>
  @page{size:${width}mm auto;margin:3mm}
  *{box-sizing:border-box}html,body{margin:0;padding:0;width:${contentWidth};max-width:${contentWidth}}
  body{font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.35;color:#000;overflow-wrap:anywhere}
  .receipt{width:100%}.center{text-align:center}.brand{font-size:16px;font-weight:800;letter-spacing:.2px;margin:0 0 3px}
  .subtitle{font-size:10px;font-weight:bold;margin:0}.muted{font-size:9px}.rule{border:0;border-top:1px dashed #000;margin:7px 0}
  .meta{font-size:9px;line-height:1.5}.meta div{display:flex;justify-content:space-between;gap:5px}
  .section-title{font-size:10px;font-weight:bold;margin:7px 0 4px}
  .item{padding:4px 0;border-bottom:1px dashed #777}.item-name{font-weight:bold;font-size:10px}.item-detail{display:flex;justify-content:space-between;gap:4px;font-size:9px;margin-top:2px}
  .total{display:flex;justify-content:space-between;align-items:flex-end;font-size:12px;font-weight:bold;margin-top:7px}.total strong{font-size:15px}
  .foot{font-size:9px;text-align:center;margin-top:10px}.spacer{height:8px}
  @media print{html,body{width:${contentWidth};margin:0;padding:0} .receipt{page-break-inside:avoid}}
  </style></head><body><main class="receipt">
  <header class="center"><h1 class="brand">KDKMP GUNUNGHALU</h1><p class="subtitle">BUKTI INPUT BARANG NON-POS</p></header>
  <hr class="rule">
  <div class="meta"><div><span>No. Transaksi</span><b>${escapeHtml(r.transactionId||"-")}</b></div><div><span>Tanggal</span><span>${escapeHtml(dateText)}</span></div><div><span>Petugas</span><span>${escapeHtml(r.userName||currentUser?.name||"-")}</span></div></div>
  <hr class="rule"><div class="section-title">DAFTAR BARANG</div>${rows}
  <div class="total"><span>TOTAL</span><strong>${rupiah(r.grandTotal||0)}</strong></div>
  <hr class="rule"><div class="foot"><b>Terima kasih</b><br>Dokumen pencatatan internal KDKMP</div><div class="spacer"></div>
  </main><script>window.onload=()=>{window.focus();window.print();};<\/script></body></html>`;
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
