import { needsExitConfirm } from './scenario-engine';
import type { ProgressMap } from './scenario-engine';

// Senaryodan yarıda çıkış onayı (saf mantık; react-native içe aktarılmaz). Ekran, expo-router'ın `usePreventRemove` kancasına
// `shouldPreventExit(...)` sonucunu ve `createExitPrompt(...)` işleyicisini verir. SDK 58'de eski çıkış-öncesi gezinme olayı artık
// yayınlanmaz; çıkışı engelleyen ve engellenen eylemi `repeat()` ile sürdüren tek yol bu kancadır.

export const EXIT_ALERT_TITLE = 'Senaryodan çıkılsın mı?';
export const EXIT_ALERT_MESSAGE = 'Şu ana kadarki ilerlemen kaydedilmez. Senaryoyu baştan çalışabilirsin.';

/**
 * Ekrandan çıkış engellensin mi? İlerleme var ve senaryo bitmediyse evet; kullanıcı "Çık"ı onayladıysa (`leaving`) hayır.
 * `leaving`, kancanın `preventRemove` değeri ile gerçek engelleme durumunun senkron kalmasını sağlar.
 */
export function shouldPreventExit(progress: ProgressMap, finished: boolean, leaving: boolean): boolean {
  return !leaving && needsExitConfirm(progress, finished);
}

export interface ExitAlertButton {
  text: string;
  style: 'cancel' | 'destructive';
  onPress: () => void;
}

export interface ExitAlertOptions {
  cancelable: boolean;
  onDismiss: () => void;
}

/** `Alert.alert` ile uyumlu uyarı gösterici (ekran `Alert.alert`'i verir; testler sahte bir tane verir). */
export type ExitAlertFn = (title: string, message: string, buttons: ExitAlertButton[], options: ExitAlertOptions) => void;

export interface ExitPromptDeps {
  alert: ExitAlertFn;
  /** Kullanıcı "Çık"ı onayladı: ekran `leaving` durumuna geçer (çıkış engeli kalkar). */
  leave: () => void;
}

/**
 * Engellenen her çıkış denemesinde çağrılacak işleyiciyi üretir (`usePreventRemove` geri çağrısı).
 * - Uyarı açıkken gelen yeni denemeler ikinci bir uyarı açmaz (çıkış engelli kalır).
 * - "Devam et" ve uyarıyı kapatma (onDismiss) korumayı bırakır; sonraki deneme yeniden sorar.
 * - "Çık": koruma bırakılır, `leave()` çağrılır, sonra `repeat()` engellenen eylemi sürdürür.
 */
export function createExitPrompt({ alert, leave }: ExitPromptDeps): (event: { repeat: () => void }) => void {
  let open = false;
  const release = () => { open = false; };
  return ({ repeat }) => {
    if (open) return;
    open = true;
    alert(
      EXIT_ALERT_TITLE,
      EXIT_ALERT_MESSAGE,
      [
        { text: 'Devam et', style: 'cancel', onPress: release },
        {
          text: 'Çık',
          style: 'destructive',
          onPress: () => {
            release();
            leave();
            repeat();
          },
        },
      ],
      { cancelable: true, onDismiss: release },
    );
  };
}
