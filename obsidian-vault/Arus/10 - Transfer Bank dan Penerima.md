# Transfer Bank dan Penerima

Terkait: [[00 - Index]], [[02 - Aturan Produk]], [[05 - Model Data dan Ledger]],
[[07 - Keamanan Backup Restore]], [[09 - Daya Tahan Saldo]].

## Tujuan

Mencatat transfer yang sudah dilakukan lewat bank/m-banking, bukan mengirim uang
dari Arus. Nama pemilik rekening diisi manual; tidak ada verifikasi rekening bank.

## Alur

1. Buka Catat > Transfer.
2. Pilih Rekening sendiri atau Penerima lain.
3. Untuk penerima lain, pilih rekening sumber dan kategori pengeluaran.
4. Pilih penerima tersimpan atau tambah bank tujuan, nomor rekening, dan atas nama.
5. Aktifkan Simpan ke daftar penerima bila data akan dipakai lagi, lalu Simpan dan pilih.
   Tanpa opsi tersebut, Gunakan penerima hanya mengisi transaksi saat ini.
6. Isi nominal, biaya admin opsional (default nol), tanggal, dan catatan.
7. Periksa total saldo yang berkurang lalu Catat transfer.

Penyimpanan penerima merupakan aksi tersendiri. Penerima yang sudah disimpan tetap
ada meskipun formulir transfer dibatalkan. Daftar mendukung pencarian, edit, dan hapus.
Hapus mengarsipkan penerima; riwayat lama tetap utuh.

## Aturan ledger

- Transfer internal tetap berupa pasangan `TRANSFER_OUT` / `TRANSFER_IN`.
  Total saldo milik pengguna tetap sama.
- Transfer eksternal memakai satu transaksi `EXPENSE` / `EXTERNAL_TRANSFER`.
  `transactions.amount = nominal transfer + biaya admin`; tidak membuat kredit
  ke rekening penerima yang bukan milik pengguna.
- Kategori wajib kategori pengeluaran aktif. Seluruh debit termasuk biaya admin
  masuk kategori tersebut, laporan pengeluaran, arus kas, dan rata-rata Budget Health.
- Biaya admin rupiah utuh dan tidak negatif. Nominal harus positif. Total debit
  tidak boleh melampaui batas nominal atau saldo rekening sumber.
- Ledger dan detail transfer disimpan dalam satu transaksi SQLite, sehingga
  kegagalan salah satunya tidak meninggalkan saldo atau riwayat setengah jadi.

## Data dan riwayat

- Migrasi skema v3 menambah `transfer_recipients` dan `transfer_details`.
- Nomor rekening adalah TEXT, sehingga angka nol di depan tetap ada.
- Bank diseragamkan ke huruf kapital, spasi dibersihkan. Nomor rekening 4-34 angka;
  batas ini validasi input umum, bukan validasi resmi bank tertentu.
- Kombinasi bank dan nomor rekening unik. Penerima aktif yang sama tidak diduplikasi.
- Detail transaksi menyimpan snapshot rekening sumber, bank tujuan, nomor rekening,
  atas nama, nominal, dan biaya. Edit rekening atau penerima tidak menulis ulang snapshot.
- Jika penerima tersimpan berubah sebelum pencatatan, penyimpanan ditolak dan
  pengguna diminta memilih ulang penerima.
- Riwayat menampilkan sumber ke bank tujuan dan nama penerima. Detail menampilkan
  nomor rekening, biaya, kategori, dan total keluar. Filter Transfer mencakup internal
  dan eksternal; pencarian mendukung nama, bank, nomor rekening, serta catatan.
- Nomor rekening di daftar penerima disamarkan, tetapi ditampilkan lengkap saat
  dipilih untuk diperiksa. Di detail riwayat, Sembunyikan nominal juga menyamarkan nomor.
- Data tetap lokal di SQLite. Backup JSON mencakup penerima dan detail transfer,
  termasuk yang diarsipkan. Backup tidak terenkripsi, jadi mengandung data penerima sensitif.
- Restore v1/v2 tetap didukung dengan daftar penerima kosong. Backup v3 wajib membawa
  kedua tabel dan memiliki relasi serta total nominal yang valid.

## Graf

```mermaid
flowchart TD
  Form[Catat transfer] --> Mode{Tujuan}
  Mode -->|Rekening sendiri| Internal[Debit dan kredit antar rekening]
  Mode -->|Penerima lain| Recipient[Pilih penerima atau isi baru]
  Recipient --> Save{Simpan penerima?}
  Save -->|Ya| Contacts[(transfer_recipients)]
  Save -->|Tidak| OneTime[Penerima sekali pakai]
  Contacts --> Input[Nominal, biaya, kategori, tanggal]
  OneTime --> Input
  Input --> Atomic[Transaksi database atomik]
  Atomic --> Ledger[(transactions: EXTERNAL_TRANSFER)]
  Atomic --> Snapshot[(transfer_details: snapshot)]
  Ledger --> History[Riwayat dan laporan]
  Snapshot --> History
  Contacts --> Backup[Backup JSON v3]
  Snapshot --> Backup
```

## Verifikasi

Tes mencakup saldo dan biaya, snapshot setelah edit/arsip, rekening duplikat,
nomor berawalan nol, rollback, filter/pencarian, backup baru/lama, validasi,
penerima sekali pakai/tersimpan, dan pencegahan simpan ganda.

Sebelum rilis, uji di perangkat Android/iOS: keyboard formulir penerima, nama panjang,
daftar kosong, edit/hapus, mode terang/gelap, font besar, serta backup/restore.
