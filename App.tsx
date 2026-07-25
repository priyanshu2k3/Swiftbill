import { useKeepAwake } from '@thehale/react-native-keep-awake';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Linking,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import BackgroundFetch from 'react-native-background-fetch';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { setupDatabase } from './db/TableDefination';
import Header from './src/components/Header';
import AddItems from './src/screen/AddItems';
import EditItems from './src/screen/EditItems';
import SalesHistory from './src/screen/SalesHistory';
import Configuration from './src/screen/Configuration';
import type { SaleLine } from './db/SalesOperations';
import {
  backupToGoogleDrive,
  backupSalesOrdersToGoogleDrive,
  restoreItemsFromGoogleDrive,
  runNightlyBackup,
} from './src/services/DriveBackup';
import { createCompleteItemCatalogue, createItemCatalogue } from './src/services/CatalogueFile';

const App = () => {
  useKeepAwake();

  const [isDbReady, setIsDbReady] = useState(false);
  const [dbError, setDbError] = useState(false);
  const [activeAction, setActiveAction] = useState<
    'add' | 'edit' | 'sales' | 'configuration'
  >('add');
  const [editAction, setEditAction] = useState<
    'create' | 'update' | 'delete' | null
  >(null);
  const [repeatSaleLines, setRepeatSaleLines] = useState<SaleLine[] | null>(
    null,
  );
  const [dataVersion, setDataVersion] = useState(0);
  const [incomingBillUri, setIncomingBillUri] = useState<string | null>(null);
  const [importRequest, setImportRequest] = useState(0);

  useEffect(() => {
    const subscription = Linking.addEventListener('url', event =>
      setIncomingBillUri(event.url),
    );
    void Linking.getInitialURL().then(url => {
      if (url) setIncomingBillUri(url);
    });
    const initializeApp = async () => {
      const success = await setupDatabase();
      if (success) {
        setIsDbReady(true);
        void BackgroundFetch.configure(
          {
            minimumFetchInterval: 15,
            stopOnTerminate: false,
            startOnBoot: true,
          },
          async taskId => {
            try {
              await runNightlyBackup();
            } catch (error) {
              console.error('Nightly backup failed:', error);
            } finally {
              BackgroundFetch.finish(taskId);
            }
          },
          async taskId => BackgroundFetch.finish(taskId),
        );
      } else {
        setDbError(true);
      }
    };

    void initializeApp();
    return () => subscription.remove();
  }, []);

  const handleActionSelect = (
    action:
      | 'create'
      | 'update'
      | 'delete'
      | 'sales'
      | 'backup'
      | 'salesBackup'
      | 'sync'
      | 'configuration'
      | 'import'
      | 'catalogue'
      | 'completeCatalogue',
  ) => {
    if (action === 'backup') {
      void backupToGoogleDrive()
        .then(changed =>
          Alert.alert(
            'Backup complete',
            changed
              ? 'Changed item data was saved to Google Drive.'
              : 'No item changes found; no new backup was created.',
          ),
        )
        .catch(error =>
          Alert.alert(
            'Backup failed',
            error instanceof Error
              ? error.message
              : 'Unable to save the backup.',
          ),
        );
      return;
    }

    if (action === 'salesBackup') {
      void backupSalesOrdersToGoogleDrive()
        .then(() =>
          Alert.alert(
            'Backup complete',
            'Sales orders were saved to Google Drive.',
          ),
        )
        .catch(error =>
          Alert.alert(
            'Backup failed',
            error instanceof Error
              ? error.message
              : 'Unable to save sales orders.',
          ),
        );
      return;
    }

    if (action === 'sync') {
      Alert.alert(
        'Restore items from Drive?',
        'This replaces local item data with the item backup. Invoice history will not be downloaded or changed.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Restore items',
            style: 'destructive',
            onPress: () => {
              void restoreItemsFromGoogleDrive()
                .then(() => {
                  setDataVersion(version => version + 1);
                  Alert.alert(
                    'Sync complete',
                    'Item data was restored. Invoices were not downloaded.',
                  );
                })
                .catch(error =>
                  Alert.alert(
                    'Sync failed',
                    error instanceof Error
                      ? error.message
                      : 'Unable to restore item data.',
                  ),
                );
            },
          },
        ],
      );
      return;
    }
    if (action === 'configuration') {
      setActiveAction('configuration');
      setEditAction(null);
      return;
    }
    if (action === 'import') {
      setActiveAction('add');
      setEditAction(null);
      setImportRequest(value => value + 1);
      return;
    }

    if (action === 'catalogue') {
      void createItemCatalogue()
        .then(path =>
          Alert.alert(
            'Catalogue created',
            `Saved in the phone's Downloads folder:\n${path}`,
          ),
        )
        .catch(error =>
          Alert.alert(
            'Catalogue failed',
            error instanceof Error
              ? error.message
              : 'Unable to create the catalogue.',
          ),
        );
      return;
    }

    if (action === 'completeCatalogue') {
      void createCompleteItemCatalogue()
        .then(path => Alert.alert('Complete catalogue created', `All item fields were exported, including prices.\n\nSaved in Downloads:\n${path}`))
        .catch(error => Alert.alert('Catalogue failed', error instanceof Error ? error.message : 'Unable to create the complete catalogue.'));
      return;
    }

    if (action === 'sales') {
      setActiveAction('sales');
      setEditAction(null);
      return;
    }

    setActiveAction('edit');
    setEditAction(action);
  };

  const handleCloseEdit = () => {
    setActiveAction('add');
    setEditAction(null);
  };

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (activeAction === 'add') {
          return false;
        }

        handleCloseEdit();
        return true;
      },
    );

    return () => subscription.remove();
  }, [activeAction]);

  const handleRepeatSale = (lines: SaleLine[]) => {
    setRepeatSaleLines(lines);
    setEditAction(null);
    setActiveAction('add');
  };

  if (dbError) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Failed to initialize the database.</Text>
        <Text>Please restart the app and try again.</Text>
      </View>
    );
  }

  if (!isDbReady) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Preparing Swiftbill…</Text>
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <View style={styles.appContainer}>
        <Header
          showBack={activeAction !== 'add'}
          onBack={handleCloseEdit}
          onActionSelect={handleActionSelect}
        />

        <View style={styles.mainContent}>
          {activeAction === 'add' ? (
            <AddItems
              key={`add-${dataVersion}`}
              repeatSaleLines={repeatSaleLines}
              incomingBillUri={incomingBillUri}
              importRequest={importRequest}
            />
          ) : activeAction === 'edit' ? (
            <EditItems
              key={`edit-${dataVersion}`}
              action={editAction}
              onClose={handleCloseEdit}
            />
          ) : activeAction === 'sales' ? (
            <SalesHistory
              key={`sales-${dataVersion}`}
              onRepeatSale={handleRepeatSale}
            />
          ) : (
            <Configuration />
          )}
        </View>
      </View>
    </SafeAreaProvider>
  );
};

const styles = StyleSheet.create({
  appContainer: {
    flex: 1,
    backgroundColor: '#f5f7fb',
  },
  mainContent: {
    flex: 1,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  errorText: {
    color: '#d9534f',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    color: '#333',
  },
});

export default App;
