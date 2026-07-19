import AsyncStorage from '@react-native-async-storage/async-storage';

export type PrintPaperSize = '58mm' | '80mm' | 'A4' | 'custom';

export type AppConfiguration = {
  businessName: string;
  address: string;
  phone: string;
  taxNumber: string;
  invoiceFooter: string;
  paperSize: PrintPaperSize;
  customWidthMm: string;
  marginMm: string;
  fontSize: string;
  showTaxNumber: boolean;
};

const STORAGE_KEY = '@swiftbill/configuration';

export const defaultConfiguration: AppConfiguration = {
  businessName: 'Swiftbill',
  address: '',
  phone: '',
  taxNumber: '',
  invoiceFooter: 'Thank you for your business!',
  paperSize: '80mm',
  customWidthMm: '80',
  marginMm: '4',
  fontSize: '11',
  showTaxNumber: true,
};

export const getAppConfiguration = async (): Promise<AppConfiguration> => {
  const saved = await AsyncStorage.getItem(STORAGE_KEY);
  if (!saved) {
    return defaultConfiguration;
  }

  try {
    return { ...defaultConfiguration, ...JSON.parse(saved) };
  } catch {
    return defaultConfiguration;
  }
};

export const saveAppConfiguration = async (configuration: AppConfiguration) => {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(configuration));
};
