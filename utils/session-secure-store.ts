// Web ve test ortamı: SecureStore yoktur; oturum mevcut AsyncStorage davranışında kalır.
import type { SecureItemStore } from './session-storage';

export const sessionSecureStore: SecureItemStore | null = null;
