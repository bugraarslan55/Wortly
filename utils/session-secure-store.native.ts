// iOS/Android: oturum değerleri cihaz anahtarlığında (SecureStore) tutulur.
// AFTER_FIRST_UNLOCK: cihaz ilk açıldıktan sonra okunabilir; arka planda jeton yenileme cihaz kilitliyken de çalışır.
// THIS_DEVICE_ONLY: değer iCloud/yedek ile başka bir cihaza taşınmaz.
import * as SecureStore from 'expo-secure-store';
import type { SecureItemStore } from './session-storage';

const OPTIONS = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

export const sessionSecureStore: SecureItemStore | null = {
  getItemAsync: key => SecureStore.getItemAsync(key, OPTIONS),
  setItemAsync: (key, value) => SecureStore.setItemAsync(key, value, OPTIONS),
  deleteItemAsync: key => SecureStore.deleteItemAsync(key, OPTIONS),
};
