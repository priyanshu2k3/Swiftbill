import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Button,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import {
  getAllItems,
  updateSearchItem,
  deleteSearchItem,
  createNewItem,
} from '../../db/ItemOperations';
import type { Item } from '../../db/TableDefination';

type EditItemsProps = {
  action?: 'create' | 'update' | 'delete' | null;
  onClose?: () => void;
};

const EditItems: React.FC<EditItemsProps> = ({ action, onClose }) => {
  const [items, setItems] = useState<Item[]>([]);
  const [selected, setSelected] = useState<Item | null>(null);

  // form fields
  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState<number | string>(1);
  const [sellingPrice, setSellingPrice] = useState<number | string>(0);
  const [purchasePrice, setPurchasePrice] = useState<number | string>(0);
  const [unit, setUnit] = useState('');

  const loadItems = async () => {
    try {
      const all = await getAllItems();
      setItems(all);
    } catch (err) {
      console.error('Failed to load items', err);
    }
  };

  useEffect(() => {
    loadItems();
  }, []);

  const onSelect = (item: Item) => {
    setSelected(item);
    setItemName(item.item_name || '');
    setQuantity(item.quantity ?? 1);
    setSellingPrice(item.selling_price ?? 0);
    setPurchasePrice(item.purchase_price ?? 0);
    setUnit((item as any).unit || '');
  };

  const clearForm = () => {
    setSelected(null);
    setItemName('');
    setQuantity(1);
    setSellingPrice(0);
    setPurchasePrice(0);
    setUnit('');
  };

  const handleCreate = async () => {
    if (!itemName.trim()) {
      Alert.alert('Validation Error', 'Please enter an item name.');
      return;
    }

    try {
      const success = await createNewItem(
        itemName,
        Number(quantity) || 0,
        Number(sellingPrice) || 0,
        Number(purchasePrice) || 0,
        unit || 'Piece',
        itemName,
      );

      if (success) {
        Alert.alert('Success', `${itemName} created successfully!`);
        clearForm();
        await loadItems();
        if (onClose) onClose();
      } else {
        Alert.alert('Error', 'Failed to create item.');
      }
    } catch (err) {
      console.error('Create failed', err);
      Alert.alert('Error', 'Failed to create item.');
    }
  };

  const handleUpdate = async () => {
    if (!selected) {
      Alert.alert(
        'No item selected',
        'Please pick an item from the list to update.',
      );
      return;
    }

    const updates: Partial<Item> = {
      item_name: itemName,
      quantity: Number(quantity) || 0,
      selling_price: Number(sellingPrice) || 0,
      purchase_price: Number(purchasePrice) || 0,
      unit: unit as any,
    } as Partial<Item>;

    try {
      await updateSearchItem(selected.id, updates as any);
      Alert.alert('Success', 'Item updated successfully.');
      await loadItems();
      clearForm();
      if (onClose) onClose();
    } catch (err) {
      console.error('Update failed', err);
      Alert.alert('Error', 'Failed to update item.');
    }
  };

  const handleDelete = async () => {
    if (!selected) {
      Alert.alert('No item selected', 'Please pick an item to delete.');
      return;
    }

    Alert.alert(
      'Confirm Deletion',
      `Are you sure you want to delete "${selected.item_name}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteSearchItem(selected.id);
              Alert.alert('Deleted', `"${selected.item_name}" deleted successfully.`);
              clearForm();
              await loadItems();
              if (onClose) onClose();
            } catch (err) {
              console.error('Delete failed', err);
              Alert.alert('Error', 'Failed to delete item.');
            }
          },
        },
      ],
    );
  };

  const renderItem = ({ item }: { item: Item }) => (
    <TouchableOpacity
      style={[styles.listItem, selected?.id === item.id && styles.selectedItem]}
      onPress={() => onSelect(item)}
    >
      <Text style={styles.itemTitle}>{item.item_name}</Text>
      <Text style={styles.itemSub}>Qty: {item.quantity} | ₹{item.selling_price}</Text>
    </TouchableOpacity>
  );

  // Render based on the action prop
  const getActionButtons = () => {
    if (!action) {
      return (
        <TouchableOpacity style={styles.infoButton} disabled>
          <Text style={styles.infoButtonText}>
            Select an option from the menu
          </Text>
        </TouchableOpacity>
      );
    }

    switch (action) {
      case 'create':
        return (
          <View style={styles.actionButton}>
            <Text style={styles.actionTitle}>➕ Create New Item</Text>
            <TouchableOpacity
              style={[styles.button, styles.createButton]}
              onPress={handleCreate}
            >
              <Text style={styles.buttonText}>Create Item</Text>
            </TouchableOpacity>
            {onClose && (
              <TouchableOpacity
                style={[styles.button, styles.cancelButton]}
                onPress={() => {
                  clearForm();
                  onClose();
                }}
              >
                <Text style={styles.buttonText}>Cancel</Text>
              </TouchableOpacity>
            )}
          </View>
        );

      case 'update':
        return (
          <View style={styles.actionButton}>
            <Text style={styles.actionTitle}>✏️ Update Item</Text>
            <Text style={styles.actionHint}>
              {selected ? `Selected: ${selected.item_name}` : 'Select an item from the list'}
            </Text>
            <TouchableOpacity
              style={[
                styles.button,
                styles.updateButton,
                !selected && styles.disabledButton,
              ]}
              onPress={handleUpdate}
              disabled={!selected}
            >
              <Text style={styles.buttonText}>Update Item</Text>
            </TouchableOpacity>
            {onClose && (
              <TouchableOpacity
                style={[styles.button, styles.cancelButton]}
                onPress={() => {
                  clearForm();
                  onClose();
                }}
              >
                <Text style={styles.buttonText}>Cancel</Text>
              </TouchableOpacity>
            )}
          </View>
        );

      case 'delete':
        return (
          <View style={styles.actionButton}>
            <Text style={styles.actionTitle}>🗑️ Delete Item</Text>
            <Text style={styles.actionHint}>
              {selected
                ? `Confirm: ${selected.item_name}`
                : 'Select an item to delete'}
            </Text>
            <TouchableOpacity
              style={[
                styles.button,
                styles.deleteButton,
                !selected && styles.disabledButton,
              ]}
              onPress={handleDelete}
              disabled={!selected}
            >
              <Text style={styles.buttonText}>Delete Item</Text>
            </TouchableOpacity>
            {onClose && (
              <TouchableOpacity
                style={[styles.button, styles.cancelButton]}
                onPress={() => {
                  clearForm();
                  onClose();
                }}
              >
                <Text style={styles.buttonText}>Cancel</Text>
              </TouchableOpacity>
            )}
          </View>
        );

      default:
        return null;
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.keyboardAvoidingView}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.container}>
        <View style={styles.listContainer}>
          <Text style={styles.heading}>📦 Items</Text>
          <FlatList
            data={items}
            keyExtractor={i => String(i.id)}
            renderItem={renderItem}
            contentContainerStyle={styles.flatListContent}
            ListEmptyComponent={
              <Text style={styles.empty}>No items found</Text>
            }
          />

          <View style={styles.refreshButton}>
            <Button title="🔄 Refresh" onPress={loadItems} />
          </View>
        </View>

        <View style={styles.formContainer}>
          <Text style={styles.heading}>Item Details</Text>

          <Text style={styles.label}>Item Name</Text>
          <TextInput
            style={styles.input}
            value={itemName}
            onChangeText={setItemName}
            placeholder="Enter item name"
            editable={action === 'create' || action === 'update'}
          />

          <Text style={styles.label}>Quantity</Text>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            value={quantity === 0 ? '' : String(quantity)}
            onChangeText={t => setQuantity(t === '' ? '' : Number(t))}
            placeholder="0"
            editable={action === 'create' || action === 'update'}
          />

          <Text style={styles.label}>Selling Price (₹)</Text>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            value={sellingPrice === 0 ? '' : String(sellingPrice)}
            onChangeText={t => setSellingPrice(t === '' ? '' : Number(t))}
            placeholder="0"
            editable={action === 'create' || action === 'update'}
          />

          <Text style={styles.label}>Purchase Price (₹)</Text>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            value={purchasePrice === 0 ? '' : String(purchasePrice)}
            onChangeText={t => setPurchasePrice(t === '' ? '' : Number(t))}
            placeholder="0"
            editable={action === 'create' || action === 'update'}
          />

          <Text style={styles.label}>Unit</Text>
          <TextInput
            style={styles.input}
            value={unit}
            onChangeText={setUnit}
            placeholder="e.g., Kg, Piece"
            editable={action === 'create' || action === 'update'}
          />

          <View style={styles.actionButtonContainer}>
            {getActionButtons()}
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#fff',
  },
  listContainer: {
    width: 280,
    borderRightWidth: 1,
    borderRightColor: '#eee',
    padding: 12,
  },
  heading: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
    color: '#222',
  },
  listItem: {
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f2f2f2',
  },
  selectedItem: {
    backgroundColor: '#e8f4ff',
    borderLeftWidth: 3,
    borderLeftColor: '#007aff',
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#222',
  },
  itemSub: {
    color: '#666',
    marginTop: 4,
    fontSize: 13,
  },
  refreshButton: {
    marginTop: 12,
  },
  formContainer: {
    flex: 1,
    padding: 16,
  },
  formContainerContent: {
    paddingBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 6,
    marginTop: 8,
  },
  input: {
    height: 44,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 6,
    paddingHorizontal: 12,
    backgroundColor: '#fff',
    fontSize: 14,
  },
  actionButtonContainer: {
    marginTop: 20,
  },
  actionButton: {
    gap: 12,
  },
  actionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#222',
    marginBottom: 4,
  },
  actionHint: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
    marginBottom: 8,
  },
  infoButton: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#d0d0d0',
  },
  infoButtonText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  button: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createButton: {
    backgroundColor: '#34C759',
    borderWidth: 0,
  },
  updateButton: {
    backgroundColor: '#FF9500',
    borderWidth: 0,
  },
  deleteButton: {
    backgroundColor: '#d9534f',
    borderWidth: 0,
  },
  cancelButton: {
    backgroundColor: '#6c757d',
    borderWidth: 0,
  },
  disabledButton: {
    opacity: 0.5,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
  empty: {
    color: '#666',
    padding: 12,
    textAlign: 'center',
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  flatListContent: {
    paddingBottom: 20,
  },
});

export default EditItems;
