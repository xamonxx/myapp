# Audit Startup Android

## Temuan

- APK yang dilaporkan putih dibuat dari sumber sebelum perbaikan startup terbaru.
- Root layout sebelumnya merender `null` saat font dimuat dan splash dapat tertutup otomatis.
- Kegagalan migrasi SQLite pada versi lama tidak memiliki layar pemulihan yang jelas.
- Route index pernah menjalankan `router.replace('/onboarding')` pada saat guard navigator belum mendaftarkan route onboarding. Android mencatat aksi `REPLACE` tidak ditangani dan pemasangan baru dapat tertahan di layar bootstrap.
- Metro belum mendaftarkan ekstensi `.wasm`, sehingga bundle web `expo-sqlite` gagal walaupun berkas `wa-sqlite.wasm` tersedia di `node_modules`.
- Build development atau Expo Go tidak mereplikasi splash Android release secara penuh.

## Perbaikan

- `preventAutoHideAsync()` dipanggil pada module scope sebelum view React dirender.
- Splash baru ditutup setelah font berhasil dimuat atau menghasilkan error.
- Jika splash native tertutup lebih awal, layar loading hijau Arus tetap dirender.
- Error font, database, dan pembacaan pengaturan memiliki layar error, bukan layar kosong.
- `SQLiteProvider` memiliki `onError`, retry, dan reset lokal dengan konfirmasi.
- Selama `SQLiteProvider` merender `null`, loading overlay tetap menutup seluruh layar.
- Routing startup memakai transisi otomatis `Stack.Protected`; index, onboarding, unlock, dan area aplikasi tidak lagi saling memanggil `router.replace()` saat guard berubah.
- `(tabs)` ditempatkan sebagai tujuan pertama setelah onboarding atau unlock selesai.
- Hasil pembacaan setting, PIN, dan status onboarding ditulis ke store secara atomik agar Fast Refresh tidak meninggalkan status bootstrap setengah jadi.
- `metro.config.js` memakai konfigurasi Expo dan mendaftarkan `.wasm` sebagai asset untuk SQLite web.
- Fitur biometrik beserta plugin native dan permission dihapus; keamanan hanya memakai PIN.
- Build preview menaikkan version code otomatis agar APK lama tidak tertukar dengan APK baru.

## Gate Rilis

1. `npx expo-doctor`
2. `npm run typecheck`
3. `npm run lint`
4. `npm test -- --silent`
5. `npx expo export --platform android`
6. Build APK baru dengan profil `preview` dan uji cold start setelah instalasi bersih.
