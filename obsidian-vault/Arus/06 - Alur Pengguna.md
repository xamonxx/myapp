# Alur Pengguna

## Startup

```mermaid
flowchart TD
  Open[Buka app] --> Init[Load font dan init SQLite]
  Init --> Migrate[Jalankan migrasi]
  Migrate --> Bootstrap[Baca setting dan status PIN]
  Bootstrap --> Ready{Siap?}
  Ready -->|Belum onboarding| Onboarding[/onboarding]
  Ready -->|PIN aktif| Unlock[/unlock]
  Ready -->|Lengkap| Dashboard[/(tabs)/dashboard]
```

## Onboarding

1. Pengguna mengisi rekening pertama.
2. Pengguna mengisi saldo awal.
3. Pengguna opsional membuat PIN.
4. Repository membuat akun default dan kategori sistem.
5. Setting `onboarding_complete` disimpan.
6. App masuk ke dashboard.

## Catat Transaksi

```mermaid
flowchart TD
  Start[Tap Catat] --> PickType{Jenis}
  PickType --> Expense[Pengeluaran]
  PickType --> Income[Pemasukan]
  PickType --> Transfer[Transfer]
  Expense --> Category[Pilih kategori expense]
  Income --> CategoryIncome[Pilih kategori income]
  Transfer --> Accounts[Pilih rekening sumber dan tujuan]
  Category --> Account[Pilih rekening]
  CategoryIncome --> Account
  Account --> Validate[Validasi nominal dan saldo]
  Accounts --> Validate
  Validate --> Save[Simpan via FinanceRepository]
  Save --> Refresh[Increment revision]
  Refresh --> Back[Kembali]
```

## Utang dan Piutang

- Pengguna membuat catatan utang atau piutang.
- Pembayaran utang mengurangi saldo rekening.
- Penerimaan piutang menambah saldo rekening.
- Riwayat pembayaran tersambung ke transaksi ledger.

## Tabungan

- Pengguna membuat target tabungan.
- Setoran mengurangi saldo rekening, tetapi tetap dianggap alokasi milik pengguna.
- Penarikan menambah saldo rekening kembali.
- Progress dihitung dari kontribusi deposit minus withdrawal.

## Catatan Terkait

- [[04 - Arsitektur App]]
- [[05 - Model Data dan Ledger]]

