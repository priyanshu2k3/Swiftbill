import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';

import {
  defaultConfiguration,
  getAppConfiguration,
  saveAppConfiguration,
  type AppConfiguration,
  type PrintPaperSize,
} from '../services/AppConfiguration';

const paperOptions: Array<{ value: PrintPaperSize; label: string }> = [
  { value: '58mm', label: '58 mm receipt' },
  { value: '80mm', label: '80 mm receipt' },
  { value: 'A4', label: 'A4 page' },
  { value: 'custom', label: 'Custom width' },
];

function Configuration() {
  const [config, setConfig] = useState<AppConfiguration>(defaultConfiguration);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void getAppConfiguration().then(setConfig);
  }, []);

  const change = (key: keyof AppConfiguration, value: string | boolean) =>
    setConfig(current => ({ ...current, [key]: value }));

  const save = async () => {
    setSaving(true);
    try {
      await saveAppConfiguration(config);
      Alert.alert('Saved', 'Business and printing settings are ready for invoices.');
    } finally {
      setSaving(false);
    }
  };

  return <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <Text style={styles.title}>Configuration</Text>
    <Text style={styles.section}>Business details</Text>
    <Field label="Business name" value={config.businessName} onChangeText={value => change('businessName', value)} />
    <Field label="Address" value={config.address} multiline onChangeText={value => change('address', value)} />
    <Field label="Phone" value={config.phone} keyboardType="phone-pad" onChangeText={value => change('phone', value)} />
    <Field label="GST / Tax number" value={config.taxNumber} onChangeText={value => change('taxNumber', value)} />
    <Field label="Invoice footer" value={config.invoiceFooter} multiline onChangeText={value => change('invoiceFooter', value)} />
    <View style={styles.switchRow}><Text style={styles.label}>Show GST / Tax number</Text><Switch value={config.showTaxNumber} onValueChange={value => change('showTaxNumber', value)} /></View>

    <Text style={styles.section}>Invoice printing</Text>
    <Text style={styles.note}>Print method: Android system print dialog. Choose a USB, Bluetooth, or Wi-Fi printer there.</Text>
    <Text style={styles.label}>Paper size</Text>
    <View style={styles.options}>{paperOptions.map(option => <TouchableOpacity key={option.value} style={[styles.option, config.paperSize === option.value && styles.optionSelected]} onPress={() => change('paperSize', option.value)}><Text style={config.paperSize === option.value ? styles.optionTextSelected : styles.optionText}>{option.label}</Text></TouchableOpacity>)}</View>
    {config.paperSize === 'custom' && <Field label="Custom paper width (mm)" value={config.customWidthMm} keyboardType="decimal-pad" onChangeText={value => change('customWidthMm', value)} />}
    <Field label="Page margin (mm)" value={config.marginMm} keyboardType="decimal-pad" onChangeText={value => change('marginMm', value)} />
    <Field label="Print font size (pt)" value={config.fontSize} keyboardType="decimal-pad" onChangeText={value => change('fontSize', value)} />
    <TouchableOpacity style={styles.saveButton} disabled={saving} onPress={() => void save()}><Text style={styles.saveText}>{saving ? 'Saving...' : 'Save configuration'}</Text></TouchableOpacity>
  </ScrollView>;
}

function Field({ label, ...props }: { label: string; value: string; onChangeText: (value: string) => void; multiline?: boolean; secureTextEntry?: boolean; keyboardType?: 'default' | 'phone-pad' | 'decimal-pad' }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput style={[styles.input, props.multiline && styles.multiline]} placeholder={label} placeholderTextColor="#9ca3af" {...props} /></View>;
}

const styles = StyleSheet.create({ content: { padding: 16, paddingBottom: 36, backgroundColor: '#f5f7fb' }, title: { fontSize: 24, fontWeight: '800', color: '#111827', marginBottom: 18 }, section: { fontSize: 17, fontWeight: '800', color: '#111827', marginTop: 14, marginBottom: 10 }, label: { color: '#374151', fontWeight: '700', marginBottom: 6 }, field: { marginBottom: 12 }, input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#d1d5db', borderRadius: 10, color: '#111827', paddingHorizontal: 12, paddingVertical: 10 }, multiline: { minHeight: 68, textAlignVertical: 'top' }, switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', borderRadius: 10, padding: 12, marginTop: 2 }, note: { color: '#4b5563', lineHeight: 19, marginBottom: 14 }, options: { gap: 8 }, option: { backgroundColor: '#fff', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#d1d5db' }, optionSelected: { backgroundColor: '#eff6ff', borderColor: '#2563eb' }, optionText: { color: '#374151' }, optionTextSelected: { color: '#1d4ed8', fontWeight: '700' }, saveButton: { marginTop: 22, backgroundColor: '#2563eb', borderRadius: 10, alignItems: 'center', padding: 14 }, saveText: { color: '#fff', fontWeight: '800' } });

export default Configuration;
