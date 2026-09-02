# Arsitektur App

## Gambaran

Arus adalah managed Expo app dengan Expo Router. Root layout menyiapkan font, SQLite provider, migrasi database, bootstrap state aplikasi, theme provider, status bar, dan feedback host.

## Layer

```mermaid
flowchart TD
  User[Pengguna] --> Screens[src/app screens]
  Screens --> Components[src/components]
  Screens --> Store[Zustand app-store]
  Screens --> Repo[FinanceRepository]
  Components --> Theme[src/theme]
  Repo --> SQLite[(SQLite arus.db)]
  Repo --> Utils[src/utils]
  Bootstrap[AppBootstrap] --> Repo
  Bootstrap --> Store
  Security[pin-service] --> SecureStore[(SecureStore)]
  Settings[Settings screen] --> Backup[backup-service]
  Backup --> Repo
```

## Navigasi

Root route `src/app/index.tsx` menentukan tujuan awal:

1. Jika belum initialized, tampilkan loading.
2. Jika onboarding belum selesai, redirect ke `/onboarding`.
3. Jika app terkunci, redirect ke `/unlock`.
4. Jika siap, redirect ke `/(tabs)/dashboard`.

Tab utama:

- Dashboard.
- Transactions.
- Debts.
- Savings.
- Settings.

Form dan detail penting dibuka melalui Stack route:

- `add-transaction`
- `add-debt`
- `debt/[id]`
- `add-savings`
- `savings/[id]`
- `accounts`
- `add-account`
- `account/[id]`
- `analysis`
- `pin-setup`

## State

`useAppStore` menyimpan:

- `initialized`
- `onboardingComplete`
- `locked`
- `hideAmounts`
- `revision`

`revision` dipakai sebagai sinyal refresh setelah mutasi data.

## Catatan Terkait

- [[03 - Aturan Pengembangan]]
- [[06 - Alur Pengguna]]
- [[08 - Graf Arus]]

