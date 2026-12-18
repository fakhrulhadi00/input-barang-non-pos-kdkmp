/*
 * KONFIGURASI:
 * Isi GAS_WEB_APP_URL dengan URL deployment Web App Google Apps Script.
 * Akses admin diverifikasi di backend berdasarkan akun Google yang diizinkan.
 */
const GAS_WEB_APP_URL = "https://script.google.com/macros/s/AKfycbwWpFxbILZiBLMAdz77nw6IvXjv2mSwxL5tQpbzkxflPBoIkAECmfUCl8h8uRxIhdLf/exec";

const form = document.getElementById("itemForm");
const qtyInput = document.getElementById("quantity");
const priceInput = document.getElementById("harga");
const totalOutput = document.getElementById("total");
const message = document.getElementById("message");
const button = document.getElementById("submitButton");
const transportForm = document.getElementById("transportForm");
const responseFrame = document.getElementById("gasResponse");

const rupiah = value => new Intl.NumberFormat("id-ID", {
  style: "currency", currency: "IDR", maximumFractionDigits: 0
}).format(Number.isFinite(value) ? value : 0);

function updateTotal() {
  const qty = Number(qtyInput.value) || 0;
  const price = Number(priceInput.value) || 0;
  totalOutput.textContent = rupiah(qty * price);
}
qtyInput.addEventListener("input", updateTotal);
priceInput.addEventListener("input", updateTotal);

function showMessage(text, type) {
  message.textContent = text;
  message.className = "message " + type;
}

let pending = false;
let responseTimer;

responseFrame.addEventListener("load", () => {
  // Load pertama adalah dokumen iframe kosong; abaikan jika belum ada proses simpan.
  if (!pending) return;
});

// Respons Apps Script dikirim kembali melalui postMessage dari iframe.
// Pengecekan source memastikan pesan berasal dari iframe pengiriman kita.
window.addEventListener("message", event => {
  const trustedOrigin =
    event.origin === "https://script.google.com" ||
    event.origin.endsWith(".googleusercontent.com");

  if (!trustedOrigin) return;
  if (!pending) return;
  if (!event.data || event.data.type !== "KDKMP_SAVE_RESULT") return;

  clearTimeout(responseTimer);
  pending = false;
  button.disabled = false;
  button.textContent = "Simpan Data Barang";

  if (event.data.success) {
    showMessage(event.data.message || "Data berhasil disimpan.", "success");
    form.reset();
    document.getElementById("timestamp").value = "Dibuat otomatis saat disimpan";
    updateTotal();
  } else {
    showMessage(event.data.message || "Data gagal disimpan.", "error");
  }
});

form.addEventListener("submit", event => {
  event.preventDefault();
  if (pending) return;

  if (!GAS_WEB_APP_URL.startsWith("https://script.google.com/")) {
    showMessage("Atur GAS_WEB_APP_URL terlebih dahulu di app.js.", "error");
    return;
  }
  const nama = document.getElementById("nama").value.trim();
  const quantity = Number(qtyInput.value);
  const harga = Number(priceInput.value);

  if (!nama || !Number.isFinite(quantity) || quantity <= 0 ||
      !Number.isFinite(harga) || harga < 0) {
    showMessage("Periksa nama barang, quantity, dan harga.", "error");
    return;
  }

  document.getElementById("transportNama").value = nama;
  document.getElementById("transportQuantity").value = String(quantity);
  document.getElementById("transportHarga").value = String(harga);
  transportForm.action = GAS_WEB_APP_URL;

  pending = true;
  button.disabled = true;
  button.textContent = "Mengirim data...";
  showMessage("Mengirim data ke database. Jangan tutup halaman.", "");

  // Timeout hanya memberi tahu pengguna jika respons tidak kembali.
  responseTimer = setTimeout(() => {
    if (!pending) return;
    pending = false;
    button.disabled = false;
    button.textContent = "Simpan Data Barang";
    showMessage("Belum menerima konfirmasi. Periksa Google Sheets sebelum mencoba menyimpan ulang agar tidak terjadi data ganda.", "error");
  }, 25000);

  transportForm.submit();
});
