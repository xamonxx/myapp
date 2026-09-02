# Aturan Pengembangan

## Expo SDK

- Proyek memakai Expo SDK `55`.
- Sebelum mengubah kode Expo, baca dokumentasi versi `55.0.0`, bukan dokumentasi latest.
- URL referensi: https://docs.expo.dev/versions/v55.0.0/
- Instal package Expo dengan `npx expo install <package>` agar versi cocok dengan SDK.
- Jangan upgrade SDK sebagai bagian dari perubahan fitur kecil.

## Stack

- Expo Router sebagai entry dan navigasi.
- React Native `0.83`.
- React `19.2`.
- TypeScript strict.
- SQLite via `expo-sqlite`.
- SecureStore via `expo-secure-store`.
- Zustand untuk state sesi UI.

## Batas Tanggung Jawab

- `src/app`: route dan komposisi layar.
- `src/database`: migrasi, repository, query, validasi domain, transaksi atomic.
- `src/components`: komponen UI reusable.
- `src/stores`: state UI dan feedback global.
- `src/security`: PIN lokal.
- `src/services`: backup dan restore.
- `src/theme`: token warna, spacing, radius, tipografi, responsive metrics.
- `src/utils`: fungsi murni seperti currency, date, dan insights.

## Aturan Implementasi

- Ikuti pola repository yang sudah ada.
- Jangan menaruh logic finansial berat langsung di layar.
- Validasi domain dilakukan di repository atau util yang diuji.
- Mutasi multi-record harus memakai transaksi SQLite eksklusif.
- Jangan menghapus data finansial historis jika archive cukup.
- Setelah mutasi user-facing, panggil refresh state agar layar lain memuat ulang.
- Gunakan token tema, bukan hardcoded styling yang menyebar tanpa alasan.

## Validasi

Gunakan perintah berikut sebelum perubahan dianggap siap:

```bash
npm run typecheck
npm run lint
npm test
```

## Catatan Terkait

- [[04 - Arsitektur App]]
- [[05 - Model Data dan Ledger]]

