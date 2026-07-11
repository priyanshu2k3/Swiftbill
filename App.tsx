import { useKeepAwake } from '@thehale/react-native-keep-awake';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { setupDatabase } from './db/TableDefination';
import Header from './src/components/Header';
import AddItems from './src/screen/AddItems';
import EditItems from './src/screen/EditItems';
import SalesHistory from './src/screen/SalesHistory';
import type { SaleLine } from './db/SalesOperations';

const App = () => {
  useKeepAwake();

  const [isDbReady, setIsDbReady] = useState(false);
  const [dbError, setDbError] = useState(false);
  const [activeAction, setActiveAction] = useState<'add' | 'edit' | 'sales'>(
    'add',
  );
  const [editAction, setEditAction] = useState<
    'create' | 'update' | 'delete' | null
  >(null);
  const [repeatSaleLines, setRepeatSaleLines] = useState<SaleLine[] | null>(
    null,
  );

  useEffect(() => {
    const initializeApp = async () => {
      const success = await setupDatabase();
      if (success) {
        setIsDbReady(true);
      } else {
        setDbError(true);
      }
    };

    void initializeApp();
  }, []);

  const handleActionSelect = (
    action: 'create' | 'update' | 'delete' | 'sales',
  ) => {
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
            <AddItems repeatSaleLines={repeatSaleLines} />
          ) : activeAction === 'edit' ? (
            <EditItems
              action={editAction}
              onClose={handleCloseEdit}
            />
          ) : (
            <SalesHistory onRepeatSale={handleRepeatSale} />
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
