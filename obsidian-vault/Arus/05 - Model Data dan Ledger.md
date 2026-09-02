# Model Data dan Ledger

## Prinsip Ledger

Saldo tidak disimpan sebagai angka final di tabel rekening. Saldo dihitung dari:

```text
opening_balance + total(INCOME) - total(EXPENSE)
```

Transaksi dengan `deleted_at` tidak dihitung.

## Tabel Inti

```mermaid
erDiagram
  accounts ||--o{ transactions : owns
  categories ||--o{ transactions : classifies
  transactions ||--o| transfer_details : snapshots
  transfer_recipients o|--o{ transfer_details : recipient
  debts ||--o{ debt_payments : has
  accounts ||--o{ debt_payments : paid_from
  transactions ||--|| debt_payments : ledger_entry
  savings_goals ||--o{ savings_contributions : has
  accounts ||--o{ savings_contributions : funded_from
  transactions ||--|| savings_contributions : ledger_entry

  accounts {
    text id PK
    text name
    text type
    integer opening_balance
    text currency
    integer is_archived
  }

  transfer_recipients {
    text id PK
    text bank_name
    text account_number
    text account_holder
    integer is_archived
  }

  transfer_details {
    text transaction_id PK,FK
    text recipient_id FK
    text source_name
    text bank_name
    text account_number
    text account_holder
    integer amount
    integer fee
  }

  categories {
    text id PK
    text name
    text type
    text icon
    text color
    integer is_system
    integer is_archived
  }

  transactions {
    text id PK
    text account_id FK
    text category_id FK
    integer amount
    text type
    text transaction_kind
    text date
    text reference_type
    text reference_id
    text deleted_at
  }

  debts {
    text id PK
    text person_name
    text type
    integer principal_amount
    text due_date
  }

  debt_payments {
    text id PK
    text debt_id FK
    text account_id FK
    integer amount
    text payment_date
    text transaction_id FK
  }

  savings_goals {
    text id PK
    text name
    integer target_amount
    text deadline
    text status
  }

  savings_contributions {
    text id PK
    text savings_goal_id FK
    text account_id FK
    integer amount
    text type
    text transaction_id FK
    text date
  }
```

## Jenis Transaction Kind

- `NORMAL`: transaksi pemasukan atau pengeluaran biasa.
- `TRANSFER_OUT`: sisi keluar transfer.
- `TRANSFER_IN`: sisi masuk transfer.
- `BALANCE_ADJUSTMENT`: penyesuaian saldo rekening.
- `DEBT_PAYMENT`: pembayaran utang.
- `RECEIVABLE_PAYMENT`: penerimaan piutang.
- `SAVINGS_CONTRIBUTION`: setoran ke target tabungan.
- `SAVINGS_WITHDRAWAL`: penarikan dari target tabungan.

## Filter Insight

Dashboard dan insight mengecualikan transaksi tertentu agar maknanya tidak dobel:

- Pemasukan mengecualikan `SAVINGS_WITHDRAWAL`, `BALANCE_ADJUSTMENT`, dan `TRANSFER_IN`.
- Pengeluaran mengecualikan `SAVINGS_CONTRIBUTION`, `BALANCE_ADJUSTMENT`, dan `TRANSFER_OUT`.

## Catatan Terkait

- [[02 - Aturan Produk]]
- [[04 - Arsitektur App]]
