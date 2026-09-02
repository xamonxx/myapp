/**
 * Deklarasi minimal untuk `react-test-renderer`.
 *
 * Paketnya ada di node_modules (dibawa React) tapi tanpa tipe, dan
 * `@types/react-test-renderer` sudah tidak dirilis untuk React 19. Menuliskan
 * permukaan yang benar-benar dipakai tes di sini lebih murah daripada menambah
 * dependensi baru, dan tetap membuat `tsc --noEmit` bersih.
 */
declare module 'react-test-renderer' {
  import type { ReactElement } from 'react';

  export type ReactTestInstance = {
    props: Record<string, any>;
    parent: ReactTestInstance | null;
    findByType(type: unknown): ReactTestInstance;
    findAllByType(type: unknown): ReactTestInstance[];
  };

  export type ReactTestRenderer = {
    root: ReactTestInstance;
    unmount(): void;
    update(element: ReactElement): void;
    toJSON(): unknown;
  };

  export function act(callback: () => void | Promise<void>): void;
  export function create(element: ReactElement): ReactTestRenderer;

  const renderer: { create: typeof create; act: typeof act };
  export default renderer;
}
