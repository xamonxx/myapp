# Daya Tahan Saldo

Terkait: [[00 - Index]], [[02 - Aturan Produk]], [[05 - Model Data dan Ledger]],
[[07 - Keamanan Backup Restore]], [[08 - Graf Arus]].

Bagian **Daya tahan saldo** memperkirakan sampai tanggal berapa saldo aktif cukup
berdasarkan rata-rata pengeluaran harian.

## Aturan

1. Tanggal acuan mengikuti kalender lokal perangkat.
2. Saldo memakai rekening aktif dan transaksi sampai tanggal acuan.
3. Rata-rata memakai maksimal 30 hari kalender lengkap sebelum hari ini.
4. Minimal tujuh hari riwayat diperlukan sebelum proyeksi ditampilkan.
5. Transfer internal, penyesuaian saldo, dan alokasi tabungan tidak dianggap belanja.
6. Transaksi hari ini dan transaksi masa depan tidak masuk rata-rata.
7. Estimasi dibatasi 365+ hari dan bukan jaminan keuangan.
8. Mode sembunyikan nominal juga menyembunyikan tanggal serta durasi proyeksi.

File utama: `src/utils/budget-health.ts`, `src/database/repository.ts`,
`src/components/budget-health.tsx`, `src/app/(tabs)/dashboard/index.tsx`.

```mermaid
flowchart LR
  Ledger[Ledger SQLite] --> Balance[Saldo aktif]
  Ledger --> History[Pengeluaran 30 hari]
  History --> Average[Rata-rata harian]
  Balance --> Estimate[Hari dan tanggal estimasi]
  Average --> Estimate
  Estimate --> Dashboard[Dashboard]
```
