import React, { ReactNode, useEffect, useState } from 'react';
import { Alert, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Keychain from 'react-native-keychain';

let deviceUnlockUntil = 0;
const DEVICE_LOCK_SERVICE = 'swiftbill.purchase-price';

export default function PasswordGate({ children, label = 'Show Purchase Price' }: { children: ReactNode; label?: string }) {
  const [isUnlocked, setIsUnlocked] = useState(() => Date.now() < deviceUnlockUntil);

  useEffect(() => {
    if (Date.now() >= deviceUnlockUntil) setIsUnlocked(false);
  }, []);

  const unlock = async () => {
    try {
      const canAuthenticate = Platform.OS !== 'ios' || await Keychain.canImplyAuthentication();
      if (!canAuthenticate) {
        Alert.alert('Device lock required', 'Set a screen lock, PIN, pattern, fingerprint, or Face ID on the phone first.');
        return;
      }
      let credentials = await Keychain.getGenericPassword({ service: DEVICE_LOCK_SERVICE, authenticationPrompt: { title: 'Unlock purchase price' } });
      if (!credentials) {
        await Keychain.setGenericPassword('swiftbill', 'purchase-price', {
          service: DEVICE_LOCK_SERVICE,
          accessControl: Keychain.ACCESS_CONTROL.USER_PRESENCE,
          accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
        });
        credentials = await Keychain.getGenericPassword({ service: DEVICE_LOCK_SERVICE, authenticationPrompt: { title: 'Unlock purchase price' } });
      }
      if (credentials) {
        deviceUnlockUntil = Date.now() + 10 * 60 * 1000;
        setIsUnlocked(true);
      }
    } catch (error) {
      console.error('Device unlock failed:', error);
      Alert.alert('Unlock failed', 'Use the phone passcode, fingerprint, or face unlock to continue.');
    }
  };

  if (isUnlocked) {
    return <View><TouchableOpacity onPress={() => setIsUnlocked(false)} style={styles.hide}><Text style={styles.hideText}>Hide</Text></TouchableOpacity>{children}</View>;
  }
  return <TouchableOpacity style={styles.button} onPress={() => void unlock()}><Text style={styles.buttonText}>{label}</Text></TouchableOpacity>;
}

const styles = StyleSheet.create({
  button: { padding: 12, backgroundColor: '#007AFF', borderRadius: 6, alignItems: 'center', marginVertical: 5 },
  buttonText: { color: '#fff', fontWeight: '700' },
  hide: { alignSelf: 'flex-end', paddingBottom: 5 },
  hideText: { color: '#d9534f', fontSize: 14 },
});
