import React, { useState, useEffect, ReactNode } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  Button,
  Alert,
  StyleSheet,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface PasswordGateProps {
  children: ReactNode; // The sensitive component(s) you want to hide
  label?: string; // Custom text for the reveal button
}

export default function PasswordGate({
  children,
  label = '👁️ Authenticate to View',
}: PasswordGateProps) {
  const [isUnlocked, setIsUnlocked] = useState<boolean>(false);
  const [hasPassword, setHasPassword] = useState<boolean>(false);
  const [modalVisible, setModalVisible] = useState<boolean>(false);
  const [passwordInput, setPasswordInput] = useState<string>('');

  useEffect(() => {
    checkSecurityStatus();
  }, []);

  const checkSecurityStatus = async () => {
    try {
      const savedPassword = await AsyncStorage.getItem('app_lock_password');
      if (savedPassword !== null) {
        setHasPassword(true);
        setIsUnlocked(false); // Lock it down because a password exists
      } else {
        setHasPassword(false);
        setIsUnlocked(true); // No password set, bypass security freely
      }
    } catch (error) {
      console.log('Error reading storage', error);
      setIsUnlocked(true); // Fail-safe fallback
    }
  };

  const handleVerifyPassword = async () => {
    try {
      const savedPassword = await AsyncStorage.getItem('app_lock_password');
      if (passwordInput === savedPassword) {
        setIsUnlocked(true);
        setModalVisible(false);
        setPasswordInput('');
      } else {
        Alert.alert('Incorrect Password', 'Please try again.');
        setPasswordInput('');
      }
    } catch (error) {
      Alert.alert('Error', 'Could not read security data.');
    }
  };

  // State A: If unlocked or no password exists, show the child elements cleanly
  if (isUnlocked) {
    return (
      <View>
        {/* Render a small lock-back button if they want to hide it manually again */}
        {hasPassword && (
          <TouchableOpacity
            onPress={() => setIsUnlocked(false)}
            style={styles.hideButton}
          >
            <Text style={styles.hideText}>Hide 🙈</Text>
          </TouchableOpacity>
        )}
        {children}
      </View>
    );
  }

  // State B: Show the Eye Button instead of the hidden fields
  return (
    <View style={styles.wrapper}>
      <TouchableOpacity
        style={styles.eyeButton}
        onPress={() => setModalVisible(true)}
      >
        <Text style={styles.buttonText}>{label}</Text>
      </TouchableOpacity>

      <Modal
        visible={modalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Enter App Password</Text>
            <TextInput
              style={styles.modalInput}
              secureTextEntry={true}
              placeholder="Password..."
              placeholderTextColor="#999"
              value={passwordInput}
              onChangeText={setPasswordInput}
            />
            <View style={styles.modalButtons}>
              <Button
                title="Cancel"
                color="red"
                onPress={() => {
                  setModalVisible(false);
                  setPasswordInput('');
                }}
              />
              <Button title="Submit" onPress={handleVerifyPassword} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginVertical: 5 },
  eyeButton: {
    padding: 12,
    backgroundColor: '#007AFF',
    borderRadius: 6,
    alignItems: 'center',
  },
  buttonText: { color: 'white', fontWeight: 'bold' },
  hideButton: { alignSelf: 'flex-end', paddingBottom: 5 },
  hideText: { color: 'red', fontSize: 14 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '80%',
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 10,
    alignItems: 'center',
    elevation: 5,
  },
  modalTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 15 },
  modalInput: {
    width: '100%',
    height: 40,
    borderColor: '#ccc',
    borderWidth: 1,
    borderRadius: 5,
    paddingHorizontal: 10,
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
  },
});
