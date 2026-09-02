# Keamanan Backup Restore

## PIN Lokal

PIN disimpan lewat `expo-secure-store`.

Aturan:

- PIN harus 4 sampai 6 angka.
- PIN tidak disimpan plaintext.
- App menyimpan salt dan digest SHA-256.
- Verifikasi memakai perbandingan konstan sederhana untuk mengurangi bocoran timing.
- Jika data PIN rusak, app meminta reset data lokal dari layar pemulihan.

## Backup

Arus hanya menggunakan PIN lokal untuk membuka aplikasi. PIN disimpan di SecureStore,
bukan SQLite atau backup JSON. Lihat [[09 - Daya Tahan Saldo]].

Backup dibuat dari tabel:

- `accounts`
- `categories`
- `transactions`
- `debts`
- `debt_payments`
- `savings_goals`
- `savings_contributions`
- `settings`
- `transfer_recipients` (skema v3)
- `transfer_details` (skema v3)

Nomor rekening dan nama penerima ikut masuk backup JSON yang tidak terenkripsi.
Lihat [[10 - Transfer Bank dan Penerima]] untuk kompatibilitas backup lama.

Payload backup berisi:

- `app: Arus`
- `backupVersion: 1`
- `schemaVersion`
- `createdAt`
- `currency: IDR`
- `data`

## Restore

Restore adalah replace penuh. Sebelum mengganti data lokal, app melakukan validasi:

- Format app dan versi backup harus didukung.
- `schemaVersion` tidak boleh lebih tinggi dari schema app saat ini.
- Semua tabel wajib ada.
- Nominal harus integer aman dan lebih dari nol.
- Tipe transaksi, utang, piutang, savings, dan status harus valid.
- Relasi antar ID harus utuh.

## Risiko yang Dijaga

- Backup dari versi masa depan ditolak.
- Backup dengan relasi rusak ditolak.
- Restore dilakukan di transaksi eksklusif.
- Setelah restore, onboarding dipastikan `true`.

## Catatan Terkait

- [[02 - Aturan Produk]]
- [[05 - Model Data dan Ledger]]
