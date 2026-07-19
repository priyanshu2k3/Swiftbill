import AsyncStorage from '@react-native-async-storage/async-storage';

export const ITEMS_DIRTY_KEY = '@swiftbill/items-backup-dirty';
export const LAST_ITEM_BACKUP_KEY = '@swiftbill/last-item-backup-date';
export const LAST_INVOICE_BACKUP_KEY = '@swiftbill/last-invoice-backup-date';
export const LAST_ITEMS_HASH_KEY = '@swiftbill/last-items-hash';

export const markItemsBackupDirty = async () => {
  await AsyncStorage.setItem(ITEMS_DIRTY_KEY, 'true');
};
