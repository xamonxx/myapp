export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function formatDate(value: string | null) {
  if (!value) return 'Tanpa tenggat';
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(
    new Date(`${value}T00:00:00`),
  );
}

export function monthKey() {
  return new Date().toISOString().slice(0, 7);
}
