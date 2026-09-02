# Arus

Aplikasi pengelola kesehatan keuangan pribadi. Mencatat pemasukan, pengeluaran, utang, dan tabungan sepenuhnya di perangkatmu — offline-first untuk Android dan iOS. Dibangun dengan Expo SDK 55, React Native, TypeScript strict, Expo Router, SQLite, dan Zustand.

Dirancang dan dikembangkan oleh Ramon.

## Fitur

- onboarding rekening pertama dan saldo awal;
- ringkasan saldo tersedia, arus kas bulanan, utang, piutang, dan alokasi tabungan;
- analisa keuangan otomatis: skor kesehatan, peringkat kategori, tren bulanan, dan proyeksi akhir bulan;
- transaksi pemasukan/pengeluaran dengan kategori dan rekening, termasuk kategori buatan sendiri;
- utang/piutang dengan riwayat cicilan atomic;
- target tabungan, tambah dana, dan tarik dana atomic;
- backup JSON lewat Share Sheet dan replace-restore tervalidasi;
- PIN lokal yang di-hash dan disimpan melalui Keychain/Keystore;
- tema sistem terang/gelap, tata letak responsif, dan navigasi native.

## Integritas finansial

SQLite menjadi satu-satunya sumber data finansial. Nominal disimpan sebagai `INTEGER` rupiah, bukan floating point. Saldo rekening dihitung dari saldo awal dan ledger. Cicilan serta kontribusi tabungan menggunakan transaksi SQLite eksklusif agar linked records commit atau rollback bersama.

## Cara Arus menilai pengeluaran

Skor kesehatan disusun dari empat komponen berbobot tetap: sisa yang berhasil disimpan (40), tren terhadap bulan lalu (25), sebaran pengeluaran antar kategori (15), dan beban utang (20). Alokasi tabungan tidak dihitung sebagai pengeluaran karena uangnya masih milik pengguna, sementara pembayaran utang dihitung sebagai uang keluar tapi ditandai kewajiban, bukan belanja pilihan.

Komponen yang datanya belum ada dikeluarkan dari perhitungan lalu bobotnya dinormalisasi ulang — bukan dianggap nol. Bila bobot yang tersedia terlalu sedikit, Arus menahan vonis dan meminta data lebih dulu, alih-alih menyebut pengguna boros hanya karena pemasukan belum dicatat. Logikanya berupa fungsi murni di `src/utils/insights.ts` dan diuji di `src/utils/insights.test.ts`.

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
