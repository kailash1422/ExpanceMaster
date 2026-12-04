import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export interface NativeSmsMessage {
  id?: string;
  sender: string;
  body: string;
  timestamp: number;
}

export interface SmsInboxPluginInterface {
  hasSmsPermission(): Promise<{ granted: boolean }>;
  requestSmsPermission(): Promise<{ granted: boolean }>;
  hasNotificationListenerPermission(): Promise<{ granted: boolean }>;
  openNotificationListenerSettings(): Promise<void>;
  drainQueuedNotifications(): Promise<{ messages: NativeSmsMessage[] }>;
  getRecentSms(options?: {
    sinceTimestamp?: number;
    limit?: number;
  }): Promise<{ messages: NativeSmsMessage[] }>;
  addListener(
    eventName: 'smsReceived',
    listenerFunc: (sms: NativeSmsMessage) => void
  ): Promise<PluginListenerHandle>;
}

const SmsInbox = registerPlugin<SmsInboxPluginInterface>('SmsInbox');

export function isAndroidSmsSupported(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export default SmsInbox;
