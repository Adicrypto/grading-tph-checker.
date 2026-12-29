# Grading TPH Checker — Prototype React v0.1

## Fitur yang sudah ada
- Pemilihan profil Checker demo (Adi, Checker 2, Checker 3).
- Tampilan data dipisahkan berdasarkan Checker yang sedang dipilih (simulasi hak akses own).
- Input per TPH, daftar pemanen, afdeling AE/AF/AG, blok contoh A-01 sampai A-05.
- Lima kategori eksklusif: Mentah, Matang, Lewat matang, Busuk, Tangkai panjang.
- Total janjang dihitung otomatis dari lima kategori.
- Ambil foto dari kamera atau pilih dari galeri.
- Watermark otomatis: Checker, pemanen, afdeling, blok, TPH, waktu input, GPS dan akurasi GPS.
- Menyimpan catatan di localStorage perangkat/browser.
- Riwayat, hapus catatan, ekspor CSV.
- Manifest PWA dan service worker dasar.

## Menjalankan di komputer
1. Instal Node.js versi LTS.
2. Ekstrak ZIP.
3. Buka terminal pada folder proyek.
4. Jalankan `npm install`.
5. Jalankan `npm run dev`.
6. Untuk build: `npm run build`.

## Batasan penting versi prototipe
- Profil Checker saat ini hanya pilihan demo, belum autentikasi akun.
- Data hanya tersimpan pada browser/perangkat yang dipakai. Belum ada database bersama atau sinkronisasi antar-HP.
- `localStorage` belum cocok untuk penyimpanan foto produksi berjumlah besar; versi berikutnya perlu IndexedDB dan backend.
- Nama pemanen dan daftar blok masih data contoh, perlu diganti dengan master data afdeling yang benar.
- Waktu pada watermark adalah waktu aplikasi memproses foto. Untuk foto galeri, metadata waktu asli tidak dibaca/ditampilkan sebagai waktu pengambilan.
- GPS memerlukan izin lokasi dan umumnya membutuhkan HTTPS. Jika GPS gagal, aplikasi memberi label tidak tersedia, bukan mengarang koordinat.
- Service worker dasar menyimpan shell aplikasi; untuk instalasi/offline produksi perlu pengujian dan strategi cache aset yang lebih lengkap.

## Rencana versi berikutnya
1. IndexedDB untuk foto dan catatan offline.
2. Supabase Auth + database + storage untuk banyak Checker dan hak akses own yang benar.
3. Admin/mandor dengan akses rekap sesuai peran.
4. Master data pemanen, blok, afdeling, dan validasi TPH.
5. Sinkronisasi aman saat internet tersedia.
6. Ekspor Excel/PDF dan audit trail perubahan data.
