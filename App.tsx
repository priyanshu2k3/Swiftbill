import { useKeepAwake } from '@thehale/react-native-keep-awake';
// App.tsx
import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';

import { SafeAreaProvider } from 'react-native-safe-area-context';
import { setupDatabase } from './db/TableDefination';
import AddItems from './src/screen/AddItems';
import EditItems from './src/screen/EditItems';
import Header from './src/components/Header';
import { viewSearchItem } from './db/ItemOperations';
import type { Item } from './db/TableDefination';

const App = () => {
  useKeepAwake();
  const [isDbReady, setIsDbReady] = useState(false);
  const [dbError, setDbError] = useState(false);

  // Search result state - for dropdown display
  const [searchResults, setSearchResults] = useState<Item[]>([]);

  // Selected item state - when user selects from dropdown
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);

  // State for managing which screen/action is active
  const [activeAction, setActiveAction] = useState<'add' | 'edit'>('add');
  const [editAction, setEditAction] = useState<'create' | 'update' | 'delete' | null>(null);

  useEffect(() => {
    // We create an async function inside useEffect to handle the initialization
    const initializeApp = async () => {
      const success = await setupDatabase();

      if (success) {
        setIsDbReady(true);
      } else {
        setDbError(true);
      }
    };

    initializeApp();
  }, []); // Empty array means this runs ONCE when the app opens

  // Search handler - only shows results matching the keyword
  const handleSearch = async (keyword: string) => {
    if (!keyword || !keyword.trim()) {
      setSearchResults([]);
      setSelectedItem(null);
      return;
    }

    try {
      const results: Item[] = await viewSearchItem(keyword);
      setSearchResults(results);
    } catch (err) {
      console.error('Search failed', err);
      setSearchResults([]);
    }
  };

  // Handle item selection from dropdown
  const handleItemSelect = (item: Item) => {
    setSelectedItem(item);
    setSearchResults([]);
  };

  // Handle action selection from drawer
  const handleActionSelect = (action: 'create' | 'update' | 'delete') => {
    setActiveAction('edit');
    setEditAction(action);
  };

  // Handle closing the edit screen
  const handleCloseEdit = () => {
    setActiveAction('add');
    setEditAction(null);
  };

  // GATEKEEPER 1: Show an error if the database completely fails
  if (dbError) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>
          Failed to load database.
        </Text>
        <Text>Please restart the app.</Text>
      </View>
    );
  }

  // GATEKEEPER 2: Show a loading spinner while tables are being created
  if (!isDbReady) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0000ff" />
        <Text style={styles.loadingText}>Initializing Inventory...</Text>
      </View>
    );
  }

  // If we make it past the gatekeepers, the DB is 100% ready!
  // Render your actual app navigation or main screen here.
  return (
    <SafeAreaProvider>
      <View style={styles.appContainer}>
        {/* Global header that includes search and account icon */}
        <Header
          onSearch={handleSearch}
          onActionSelect={handleActionSelect}
          onItemSelect={handleItemSelect}
          searchResults={searchResults}
        />

        {/* Main content area. Screens will render below the header so the search + account remain visible across screens. */}
        <View style={styles.mainContent}>
          {activeAction === 'add' ? (
            <AddItems selectedItem={selectedItem} />
          ) : (
            <EditItems action={editAction} onClose={handleCloseEdit} />
          )}
        </View>
      </View>
    </SafeAreaProvider>
  );
};

const styles = StyleSheet.create({
  appContainer: {
    flex: 1,
  },
  mainContent: {
    flex: 1,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    color: 'red',
    fontSize: 18,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
  },
});

export default App;
