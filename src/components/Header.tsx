import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  TouchableWithoutFeedback,
  Animated,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { changeGoogleAccount, getGoogleAccount } from '../services/DriveBackup';

type HeaderProps = {
  showBack?: boolean;
  onBack?: () => void;
  onActionSelect?: (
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
  ) => void;
};

const Header: React.FC<HeaderProps> = ({
  showBack = false,
  onBack,
  onActionSelect,
}) => {
  const insets = useSafeAreaInsets();
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [openSection, setOpenSection] = useState<'inventory' | 'sales' | 'settings' | null>('inventory');
  const [googleAccount, setGoogleAccount] = useState<{
    email: string;
    name?: string | null;
  } | null>(null);

  // Animated value for sliding drawer from the right
  const screenWidth = Dimensions.get('window').width;
  const drawerWidth = Math.min(360, Math.round(screenWidth * 0.78));
  const anim = useRef(new Animated.Value(drawerWidth)).current; // start off-screen

  useEffect(() => {
    if (drawerVisible) {
      Animated.timing(anim, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(anim, {
        toValue: drawerWidth,
        duration: 200,
        useNativeDriver: true,
      }).start();
    }
  }, [drawerVisible, anim, drawerWidth]);

  const openDrawer = () => setDrawerVisible(true);
  const closeDrawer = () => setDrawerVisible(false);

  useEffect(() => {
    void getGoogleAccount().then(account => {
      setGoogleAccount(
        account ? { email: account.user.email, name: account.user.name } : null,
      );
    });
  }, []);


  const handleChangeGoogleAccount = async () => {
    try {
      const account = await changeGoogleAccount();
      setGoogleAccount({ email: account.email, name: account.name });
    } catch (error) {
      // Cancellation is intentionally silent; the existing account remains active.
      if (error instanceof Error && !error.message.includes('cancelled')) {
        console.error('Google account change failed:', error);
      }
    }
  };

  const handleCreate = () => {
    closeDrawer();
    onActionSelect?.('create');
  };

  const handleUpdate = () => {
    closeDrawer();
    onActionSelect?.('update');
  };

  const handleDelete = () => {
    closeDrawer();
    onActionSelect?.('delete');
  };

  const handleSales = () => {
    closeDrawer();
    onActionSelect?.('sales');
  };

  const handleBackup = () => {
    closeDrawer();
    onActionSelect?.('backup');
  };
  const handleSalesBackup = () => {
    closeDrawer();
    onActionSelect?.('salesBackup');
  };

  const handleSync = () => {
    closeDrawer();
    onActionSelect?.('sync');
  };
  const handleConfiguration = () => {
    closeDrawer();
    onActionSelect?.('configuration');
  };
  const handleImport = () => {
    closeDrawer();
    onActionSelect?.('import');
  };
  const handleCatalogue = () => {
    closeDrawer();
    onActionSelect?.('catalogue');
  };
  const handleCompleteCatalogue = () => {
    closeDrawer();
    onActionSelect?.('completeCatalogue');
  };

  return (
    <View>
      <View style={[styles.container, { paddingTop: insets.top || 8 }]}>
        {showBack && (
          <TouchableOpacity onPress={onBack} style={styles.backButton}>
            <Text style={styles.backText}>‹ Back</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity onPress={openDrawer} style={styles.accountButton}>
          <Text style={styles.accountIcon}>👤</Text>
        </TouchableOpacity>
      </View>

      {/* Right-side drawer implemented with Animated inside a transparent Modal */}
      <Modal visible={drawerVisible} transparent onRequestClose={closeDrawer}>
        <TouchableWithoutFeedback onPress={closeDrawer}>
          <View style={styles.modalOverlay} />
        </TouchableWithoutFeedback>

        <Animated.View
          style={[
            styles.rightDrawer,
            { width: drawerWidth, transform: [{ translateX: anim }] },
          ]}
        >
          <ScrollView
            contentContainerStyle={styles.drawerContent}
            showsVerticalScrollIndicator
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.drawerHeader}>
              <Text style={styles.drawerTitle}>Item Management</Text>
              <Text style={styles.accountLabel}>Google Drive account</Text>
              <Text style={styles.accountEmail}>
                {googleAccount ? googleAccount.email : 'Not signed in'}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.accountOption}
              onPress={handleChangeGoogleAccount}
            >
              <Text style={styles.accountOptionText}>
                Change Google account
              </Text>
              <Text style={styles.drawerSubText}>
                Choose the Drive account for backups
              </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.drawerSection} onPress={() => setOpenSection(openSection === 'inventory' ? null : 'inventory')}>
              <Text style={styles.drawerSectionText}>Inventory {openSection === 'inventory' ? '⌃' : '⌄'}</Text>
            </TouchableOpacity>
            {openSection === 'inventory' && <>
            <TouchableOpacity
              style={[styles.drawerOption, styles.createOption]}
              onPress={handleCreate}
            >
              <Text style={styles.createText}>➕ Create Item</Text>
              <Text style={styles.drawerSubText}>
                Add a new item to inventory
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.drawerOption, styles.configurationOption]}
              onPress={handleCompleteCatalogue}
            >
              <Text style={styles.configurationText}>Export complete catalogue</Text>
              <Text style={styles.drawerSubText}>Save every item field, including purchase and selling prices</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.drawerOption, styles.updateOption]}
              onPress={handleUpdate}
            >
              <Text style={styles.updateText}>✏️ Update Item</Text>
              <Text style={styles.drawerSubText}>
                Edit existing item details
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.drawerOption, styles.deleteOption]}
              onPress={handleDelete}
            >
              <Text style={styles.deleteText}>🗑️ Delete Item</Text>
              <Text style={styles.drawerSubText}>
                Remove an item from inventory
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.drawerOption, styles.salesOption]}
              onPress={handleSales}
            >
              <Text style={styles.salesText}>Sales history</Text>
              <Text style={styles.drawerSubText}>View completed invoices</Text>
            </TouchableOpacity>

            </>}
            <TouchableOpacity style={styles.drawerSection} onPress={() => setOpenSection(openSection === 'sales' ? null : 'sales')}>
              <Text style={styles.drawerSectionText}>Sales and data {openSection === 'sales' ? '⌃' : '⌄'}</Text>
            </TouchableOpacity>
            {openSection === 'sales' && <>
            <TouchableOpacity
              style={[styles.drawerOption, styles.backupOption]}
              onPress={handleBackup}
            >
              <Text style={styles.backupText}>Back up to Google Drive</Text>
              <Text style={styles.drawerSubText}>
                Save items and invoices now
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.drawerOption, styles.salesBackupOption]}
              onPress={handleSalesBackup}
            >
              <Text style={styles.salesBackupText}>Back up sales history</Text>
              <Text style={styles.drawerSubText}>
                Save invoice history as a separate backup
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.drawerOption, styles.syncOption]}
              onPress={handleSync}
            >
              <Text style={styles.syncText}>Restore items from Drive</Text>
              <Text style={styles.drawerSubText}>
                Restore items only; invoices stay local
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.drawerOption, styles.configurationOption]}
              onPress={handleImport}
            >
              <Text style={styles.configurationText}>Import a bill file</Text>
              <Text style={styles.drawerSubText}>
                Open a saved bill and add it to the current bill
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.drawerOption, styles.configurationOption]}
              onPress={handleCatalogue}
            >
              <Text style={styles.configurationText}>
                Export catalogue
              </Text>
              <Text style={styles.drawerSubText}>
                Save item details as a local JSON file
              </Text>
            </TouchableOpacity>

            </>}
            <TouchableOpacity
              style={[styles.drawerOption, styles.closeOption]}
              onPress={closeDrawer}
            >
              <Text style={styles.closeText}>✕ Close</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.drawerSection} onPress={() => setOpenSection(openSection === 'settings' ? null : 'settings')}>
              <Text style={styles.drawerSectionText}>Settings {openSection === 'settings' ? '⌃' : '⌄'}</Text>
            </TouchableOpacity>
            {openSection === 'settings' && <>
            <TouchableOpacity
              style={[styles.drawerOption, styles.configurationOption]}
              onPress={handleConfiguration}
            >
              <Text style={styles.configurationText}>Business and printing settings</Text>
              <Text style={styles.drawerSubText}>
                Business details and printing setup
              </Text>
            </TouchableOpacity>
            </>}
          </ScrollView>
        </Animated.View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: 12,
    backgroundColor: '#f8f8f8',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  accountButton: {
    padding: 6,
    marginLeft: 6,
    marginRight: 4,
  },
  accountIcon: {
    fontSize: 19,
  },
  backButton: {
    paddingVertical: 6,
    paddingHorizontal: 4,
    marginRight: 'auto',
  },
  backText: {
    color: '#007aff',
    fontSize: 15,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  rightDrawer: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: '#fff',
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: -2, height: 0 },
    paddingTop: 24,
  },
  drawerContent: {
    paddingBottom: 24,
  },
  drawerHeader: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: '#f0f0f0',
  },
  drawerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#222',
  },
  drawerOption: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f2f2f2',
    marginVertical: 2,
  },
  drawerSection: {
    minHeight: 54,
    marginTop: 12,
    marginHorizontal: 10,
    paddingHorizontal: 15,
    borderRadius: 12,
    justifyContent: 'center',
    backgroundColor: '#eef2ff',
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  drawerSectionText: {
    color: '#1e3a8a',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  drawerSubText: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
    fontStyle: 'italic',
  },
  createOption: {
    backgroundColor: '#f0fff0',
  },
  createText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#34C759',
  },
  updateOption: {
    backgroundColor: '#fff8f0',
  },
  updateText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FF9500',
  },
  deleteOption: {
    backgroundColor: '#fff0f0',
  },
  deleteText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#d9534f',
  },
  accountLabel: {
    marginTop: 8,
    fontSize: 12,
    color: '#666',
  },
  accountEmail: {
    marginTop: 2,
    fontSize: 13,
    color: '#111827',
  },
  accountOption: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: '#eef6ff',
    borderBottomWidth: 1,
    borderBottomColor: '#dbeafe',
  },
  accountOptionText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1d4ed8',
  },
  salesOption: {
    backgroundColor: '#eff6ff',
  },
  salesText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#007aff',
  },
  backupOption: {
    backgroundColor: '#ecfdf5',
  },
  backupText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#047857',
  },
  salesBackupOption: { backgroundColor: '#fff7ed' },
  salesBackupText: { fontSize: 15, fontWeight: '600', color: '#c2410c' },
  syncOption: {
    backgroundColor: '#f5f3ff',
  },
  syncText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#6d28d9',
  },
  configurationOption: { backgroundColor: '#fff7ed' },
  configurationText: { fontSize: 15, fontWeight: '600', color: '#c2410c' },
  closeOption: {
    marginTop: 8,
  },
  closeText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#007aff',
    textAlign: 'center',
  },
});

export default Header;
