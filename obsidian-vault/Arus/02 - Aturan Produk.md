# Aturan Produk

## Aturan Data

- SQLite adalah satu-satunya sumber kebenaran untuk data finansial.
- Zustand tidak boleh menyimpan ledger atau saldo permanen.
- Nominal uang disimpan sebagai integer rupiah.
- Jangan memakai floating point untuk nominal finansial.
- Semua tanggal domain memakai format `YYYY-MM-DD`.
- Data historis tidak boleh rusak saat entitas dihapus dari UI.

## Aturan Rekening

- Rekening aktif memiliki `is_archived = 0`.
- Rekening lama diarsipkan, bukan dihapus.
- Saldo rekening dihitung dari `opening_balance` ditambah ledger transaksi.
- Pengeluaran, transfer keluar, pembayaran utang, dan setoran tabungan harus menolak saldo tidak cukup.
- Transfer antar rekening harus membuat dua transaksi: `TRANSFER_OUT` dan `TRANSFER_IN`.

## Aturan Kategori

- Kategori dipisah berdasarkan tipe `INCOME` dan `EXPENSE`.
- Kategori sistem dibuat saat onboarding.
- Kategori custom boleh dibuat pengguna.
- Kategori diarsipkan, bukan dihapus, agar transaksi lama tetap utuh.

## Aturan Transaksi

- Nominal transaksi harus lebih dari Rp0.
- Nominal maksimum mengikuti `MAX_AMOUNT`.
- Transaksi normal wajib punya rekening dan kategori yang cocok dengan tipe transaksi.
- Transfer tidak memakai kategori karena tujuannya perpindahan antar rekening, bukan pemasukan atau pengeluaran nyata.
- Balance adjustment dicatat sebagai transaksi khusus agar jejak perubahan saldo tetap ada.

## Aturan Utang dan Piutang

- Utang dan piutang disimpan di tabel `debts`.
- Pembayaran utang membuat record `debt_payments` dan transaksi ledger terkait.
- Pembayaran utang adalah uang keluar, tetapi bukan belanja pilihan.
- Penerimaan piutang adalah uang masuk.
- Pembayaran tidak boleh melebihi sisa nominal.

## Aturan Tabungan

- Target tabungan disimpan di `savings_goals`.
- Setoran tabungan membuat `SAVINGS_CONTRIBUTION`.
- Penarikan tabungan membuat `SAVINGS_WITHDRAWAL`.
- Dana tabungan tetap bagian dari total saldo pengguna.
- Alokasi tabungan tidak dihitung sebagai pengeluaran konsumtif dalam insight.
- Target menjadi `COMPLETED` saat dana terkumpul mencapai target.

## Aturan Insight Kesehatan

- Skor kesehatan transparan dan berbobot.
- Komponen yang datanya belum tersedia dikeluarkan dari perhitungan, bukan dianggap nol.
- Jika bobot data terlalu sedikit, app menampilkan status belum cukup data.
- Komponen skor:
  - Sisa yang berhasil disimpan.
  - Tren dibanding bulan lalu.
  - Sebaran pengeluaran.
  - Beban utang.

## Catatan Terkait

- [[05 - Model Data dan Ledger]]
- [[07 - Keamanan Backup Restore]]

