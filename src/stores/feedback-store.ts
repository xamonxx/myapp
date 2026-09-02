import { create } from 'zustand';

/**
 * Umpan balik terpusat, menggantikan `Alert.alert` bawaan.
 *
 * `Alert` menggambar dialog sistem: putih terang di tengah aplikasi gelap,
 * tipografi dan lengkungannya milik OS, dan tombolnya berwarna biru iOS. Di
 * aplikasi yang seluruh permukaannya diatur DESIGN.md, ia terlihat seperti
 * berasal dari aplikasi lain. Dialog di sini memakai palet, radius, dan
 * tipografi yang sama dengan sisa aplikasi.
 *
 * Dipisah menjadi dua bentuk karena bobotnya memang berbeda:
 * - `showDialog` menghentikan alur dan menunggu keputusan — galat dan konfirmasi.
 * - `showToast` lewat sendiri — konfirmasi bahwa sesuatu sudah tersimpan.
 *   Sebelumnya keberhasilan pun memakai Alert, jadi pengguna harus menekan "OK"
 *   hanya untuk diberi tahu bahwa tidak ada yang salah.
 */

export type DialogButtonStyle = 'default' | 'cancel' | 'destructive';

export type DialogButton = {
  text: string;
  style?: DialogButtonStyle;
  onPress?: () => void | Promise<void>;
};

export type DialogTone = 'info' | 'danger' | 'success';

export type Dialog = {
  title: string;
  message?: string;
  tone: DialogTone;
  buttons: DialogButton[];
};

export type ToastTone = 'success' | 'danger' | 'info';

export type Toast = {
  /** Berubah tiap pesan supaya animasi masuk terpicu ulang. */
  id: number;
  message: string;
  tone: ToastTone;
};

type FeedbackState = {
  hosts: { id: string; priority: number }[];
  registerHost: (id: string, priority: number) => void;
  unregisterHost: (id: string) => void;
  dialog: Dialog | null;
  toast: Toast | null;
  openDialog: (dialog: Dialog) => void;
  closeDialog: () => void;
  pushToast: (message: string, tone: ToastTone) => void;
  clearToast: (id: number) => void;
};

let sequence = 0;

export const useFeedbackStore = create<FeedbackState>((set) => ({
  hosts: [],
  registerHost: (id, priority) => set((state) => ({ hosts: [...state.hosts.filter((host) => host.id !== id), { id, priority }].sort((a, b) => a.priority - b.priority) })),
  unregisterHost: (id) => set((state) => ({ hosts: state.hosts.filter((host) => host.id !== id) })),
  dialog: null,
  toast: null,
  openDialog: (dialog) => set({ dialog }),
  closeDialog: () => set({ dialog: null }),
  pushToast: (message, tone) => set({ toast: { id: (sequence += 1), message, tone } }),
  // Hanya toast yang memang sedang tampil yang boleh dibersihkan; tanpa
  // pemeriksaan id, timer milik toast lama akan menutup toast penggantinya.
  clearToast: (id) => set((state) => (state.toast?.id === id ? { toast: null } : state)),
}));

/**
 * Bentuknya sengaja menyerupai `Alert.alert(title, message, buttons)` supaya
 * pemanggil lama berpindah tanpa berubah maknanya.
 */
export function showDialog(title: string, message?: string, buttons?: DialogButton[], tone: DialogTone = 'info') {
  useFeedbackStore.getState().openDialog({
    title,
    message,
    tone,
    buttons: buttons?.length ? buttons : [{ text: 'Mengerti' }],
  });
}

/** Galat: nada merah, satu tombol tutup. */
export function showError(title: string, message?: string, buttons?: DialogButton[]) {
  showDialog(title, message, buttons, 'danger');
}

/** Konfirmasi tindakan merusak. Tombol batal selalu didahulukan. */
export function showConfirm(options: {
  title: string;
  message?: string;
  confirmText: string;
  cancelText?: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
}) {
  showDialog(
    options.title,
    options.message,
    [
      { text: options.cancelText ?? 'Batal', style: 'cancel' },
      { text: options.confirmText, style: options.destructive ? 'destructive' : 'default', onPress: options.onConfirm },
    ],
    options.destructive ? 'danger' : 'info',
  );
}

export function showToast(message: string, tone: ToastTone = 'success') {
  useFeedbackStore.getState().pushToast(message, tone);
}
