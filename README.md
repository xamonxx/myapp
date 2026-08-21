# Arus

Aplikasi finansial personal offline-first untuk Android dan iOS. Dibangun dengan Expo SDK 55, React Native, TypeScript strict, Expo Router, SQLite, dan Zustand.

## Fitur MVP

- onboarding rekening pertama dan saldo awal;
- dashboard saldo tersedia, arus kas bulanan, utang, piutang, dan alokasi tabungan;
- transaksi pemasukan/pengeluaran dengan kategori dan rekening;
- utang/piutang dengan riwayat cicilan atomic;
- target tabungan, tambah dana, dan tarik dana atomic;
- backup JSON lewat Share Sheet dan replace-restore tervalidasi;
- PIN lokal yang di-hash dan disimpan melalui Keychain/Keystore;
- tema sistem terang/gelap dan navigasi native.

## Integritas finansial

SQLite menjadi satu-satunya sumber data finansial. Nominal disimpan sebagai `INTEGER` rupiah, bukan floating point. Saldo rekening dihitung dari saldo awal dan ledger. Cicilan serta kontribusi tabungan menggunakan transaksi SQLite eksklusif agar linked records commit atau rollback bersama.

## Menjalankan

```bash
npm install
npm run android
```

Untuk iOS, gunakan Expo Go atau development build dari macOS:

```bash
npm run ios
```

Validasi proyek:

```bash
npm run typecheck
npm run lint
npm test
```

## Struktur

- `src/app`: route Expo Router saja;
- `src/database`: migration, repository, query, dan aturan atomic;
- `src/components`: komponen UI reusable;
- `src/security`: layanan PIN lokal;
- `src/services`: backup/restore;
- `src/stores`: state sesi UI; tidak menyimpan ledger;
- `src/theme`: design tokens tunggal.

Styling memakai token TypeScript dan semantic platform colors. NativeWind tidak dipakai agar sesuai primitive native SDK 55 dan menjaga satu sumber tema; keputusan ini tidak memengaruhi requirement offline atau integritas data.
