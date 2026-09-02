# Graf Arus

Catatan ini berisi graf Obsidian untuk melihat hubungan konsep utama app.

```mermaid
graph TD
  A[Arus] --> B[Local-first]
  A --> C[Expo SDK 55]
  A --> D[SQLite Ledger]
  A --> E[Expo Router]
  A --> F[UI Indonesia IDR]

  B --> G[Tanpa akun]
  B --> H[Tanpa server]
  B --> I[Backup JSON]
  B --> J[PIN Lokal]

  C --> K[React Native 0.83]
  C --> L[React 19.2]
  C --> M[expo-sqlite]
  C --> N[expo-secure-store]

  E --> O[index gate]
  O --> P[onboarding]
  O --> Q[unlock]
  O --> R[tabs]
  R --> S[dashboard]
  R --> T[transactions]
  R --> U[debts]
  R --> V[savings]
  R --> W[settings]

  D --> X[accounts]
  D --> Y[categories]
  D --> Z[transactions]
  D --> AA[debts]
  D --> AB[debt_payments]
  D --> AC[savings_goals]
  D --> AD[savings_contributions]

  Z --> AE[NORMAL]
  Z --> AF[TRANSFER_OUT IN]
  Z --> AG[DEBT_PAYMENT]
  Z --> AH[RECEIVABLE_PAYMENT]
  Z --> AI[SAVINGS_CONTRIBUTION]
  Z --> AJ[SAVINGS_WITHDRAWAL]
  Z --> AK[BALANCE_ADJUSTMENT]

  S --> AL[Dashboard Summary]
  S --> AM[Financial Insights]
  AM --> AN[Skor Kesehatan]
  AN --> AO[Sisa disimpan]
  AN --> AP[Tren bulanan]
  AN --> AQ[Sebaran kategori]
  AN --> AR[Beban utang]

  W --> AS[Kelola rekening]
  W --> AT[Kelola kategori]
  W --> AU[Export backup]
  W --> AV[Restore backup]
  W --> AW[Sembunyikan nominal]
  W --> AX[Kunci PIN]
```

## Wikilink Graph

- [[01 - Tentang Arus]] menjelaskan identitas produk.
- [[02 - Aturan Produk]] menjelaskan aturan domain.
- [[03 - Aturan Pengembangan]] menjelaskan aturan teknis.
- [[04 - Arsitektur App]] menjelaskan layer aplikasi.
- [[05 - Model Data dan Ledger]] menjelaskan schema dan ledger.
- [[06 - Alur Pengguna]] menjelaskan flow utama.
- [[07 - Keamanan Backup Restore]] menjelaskan privasi dan portabilitas data.

