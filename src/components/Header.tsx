import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TouchableWithoutFeedback,
  Animated,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type HeaderProps = {
  showBack?: boolean;
  onBack?: () => void;
  onActionSelect?: (action: 'create' | 'update' | 'delete' | 'sales') => void;
};

const Header: React.FC<HeaderProps> = ({
  showBack = false,
  onBack,
  onActionSelect,
}) => {
  const insets = useSafeAreaInsets();
  const [drawerVisible, setDrawerVisible] = useState(false);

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
          <View style={styles.drawerHeader}>
            <Text style={styles.drawerTitle}>Item Management</Text>
          </View>

          <TouchableOpacity
            style={[styles.drawerOption, styles.createOption]}
            onPress={handleCreate}
          >
            <Text style={styles.createText}>➕ Create Item</Text>
            <Text style={styles.drawerSubText}>Add a new item to inventory</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.drawerOption, styles.updateOption]}
            onPress={handleUpdate}
          >
            <Text style={styles.updateText}>✏️ Update Item</Text>
            <Text style={styles.drawerSubText}>Edit existing item details</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.drawerOption, styles.deleteOption]}
            onPress={handleDelete}
          >
            <Text style={styles.deleteText}>🗑️ Delete Item</Text>
            <Text style={styles.drawerSubText}>Remove an item from inventory</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.drawerOption, styles.salesOption]}
            onPress={handleSales}
          >
            <Text style={styles.salesText}>Recent sales</Text>
            <Text style={styles.drawerSubText}>View completed invoices</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.drawerOption, styles.closeOption]}
            onPress={closeDrawer}
          >
            <Text style={styles.closeText}>✕ Close</Text>
          </TouchableOpacity>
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
  salesOption: {
    backgroundColor: '#eff6ff',
  },
  salesText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#007aff',
  },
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
