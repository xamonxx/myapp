import type { NotificationResponse } from 'expo-notifications';

import { extractNotificationRoute } from './notification-service';

function response(route: string) {
  return { notification: { request: { content: { data: { route } } } } } as unknown as NotificationResponse;
}

describe('tujuan notifikasi Arus', () => {
  it.each(['/notifications', '/(tabs)/savings', '/debt/id-123'])('menerima %s', (route) => {
    expect(extractNotificationRoute(response(route))).toBe(route);
  });

  it.each(['//example.com', '/pin-setup', '/debt/../accounts', '/debt/abc?x=1'])('menolak %s', (route) => {
    expect(extractNotificationRoute(response(route))).toBeNull();
  });
});
