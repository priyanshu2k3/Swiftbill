import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import {
  createNewItem,
  deleteSearchItem,
  getAllItems,
  updateSearchItem,
} from '../../db/ItemOperations';
import { Unit, type Item } from '../../db/TableDefination';

const gramQuantityOptions = [100, 200, 250, 500, 1000];

type EditItemsProps = {
  action?: 'create' | 'update' | 'delete' | null;
  selectedItem?: Item | null;
  onClose?: () => void;
};

const EditItems: React.FC<EditItemsProps> = ({
  action,
  selectedItem,
  onClose,
}) => {
  const [items, setItems] = useState<Item[]>([]);
  const [selected, setSelected] = useState<Item | null>(null);
  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [unit, setUnit] = useState('Piece');
  const [searchTags, setSearchTags] = useState('');
  const [filter, setFilter] = useState('');
  const [saving, setSaving] = useState(false);
  const [unitPickerVisible, setUnitPickerVisible] = useState(false);

  const loadItems = async () => {
    setItems(await getAllItems());
  };

  useEffect(() => {
    void loadItems();
  }, [action]);

  useEffect(() => {
    if (selectedItem && action !== 'create') {
      selectItem(selectedItem);
    }
  }, [selectedItem, action]);

  const filteredItems = useMemo(() => {
    const query = filter.trim().toLowerCase();
    if (!query) {
      return items;
    }

    return items.filter(item =>
      `${item.item_name} ${item.search_tags || ''}`
        .toLowerCase()
        .includes(query),
    );
  }, [filter, items]);

  const unitOptions = useMemo(
    () =>
      Array.from(
        new Set([
          ...Object.values(Unit),
          ...items.map(item => String(item.unit || '')).filter(Boolean),
        ]),
      ),
    [items],
  );

  const isGramUnit = ['gram', 'grams', 'gm'].includes(
    unit.trim().toLowerCase(),
  );

  const selectItem = (item: Item) => {
    setSelected(item);
    setItemName(item.item_name || '');
    setQuantity(String(item.quantity ?? 0));
    setSellingPrice(String(item.selling_price ?? 0));
    setPurchasePrice(String(item.purchase_price ?? 0));
    setUnit(String(item.unit || 'Piece'));
    setSearchTags(item.search_tags || '');
  };

  const clearForm = () => {
    setSelected(null);
    setItemName('');
    setQuantity('');
    setSellingPrice('');
    setPurchasePrice('');
    setUnit('Piece');
    setSearchTags('');
  };

  const getValidatedValues = () => {
    const parsedQuantity = Number(quantity);
    const parsedSellingPrice = Number(sellingPrice);
    const parsedPurchasePrice = Number(purchasePrice);

    if (!itemName.trim()) {
      Alert.alert('Validation error', 'Please enter an item name.');
      return null;
    }

    if (!Number.isFinite(parsedQuantity) || parsedQuantity < 0) {
      Alert.alert('Validation error', 'Quantity must be zero or greater.');
      return null;
    }

    if (!Number.isFinite(parsedSellingPrice) || parsedSellingPrice < 0) {
      Alert.alert('Validation error', 'Selling price must be zero or greater.');
      return null;
    }

    if (!Number.isFinite(parsedPurchasePrice) || parsedPurchasePrice < 0) {
      Alert.alert(
        'Validation error',
        'Purchase price must be zero or greater.',
      );
      return null;
    }

    return {
      itemName: itemName.trim(),
      quantity: parsedQuantity,
      sellingPrice: parsedSellingPrice,
      purchasePrice: parsedPurchasePrice,
      unit: unit.trim() || 'Piece',
      searchTags: searchTags.trim() || itemName.trim(),
    };
  };

  const handleCreate = async () => {
    const values = getValidatedValues();
    if (!values) {
      return;
    }

    setSaving(true);
    try {
      const success = await createNewItem(
        values.itemName,
        values.quantity,
        values.sellingPrice,
        values.purchasePrice,
        values.unit,
        values.searchTags,
      );

      if (!success) {
        throw new Error('Insert returned no changed rows.');
      }

      Alert.alert('Item created', `${values.itemName} was added to inventory.`);
      clearForm();
      await loadItems();
    } catch (error) {
      console.error('Create failed:', error);
      Alert.alert('Error', 'The item could not be created.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async () => {
    if (!selected) {
      Alert.alert('No item selected', 'Choose an inventory item to update.');
      return;
    }

    const values = getValidatedValues();
    if (!values) {
      return;
    }

    setSaving(true);
    try {
      const success = await updateSearchItem(selected.id, {
        item_name: values.itemName,
        search_tags: values.searchTags,
        quantity: values.quantity,
        selling_price: values.sellingPrice,
        purchase_price: values.purchasePrice,
        unit: values.unit,
      });

      if (!success) {
        throw new Error('Update returned no changed rows.');
      }

      Alert.alert('Item updated', `${values.itemName} was updated.`);
      clearForm();
      await loadItems();
    } catch (error) {
      console.error('Update failed:', error);
      Alert.alert('Error', 'The item could not be updated.');
    } finally {
      setSaving(false);
    }
  };

  const performDelete = async () => {
    if (!selected) {
      return;
    }

    setSaving(true);
    try {
      const success = await deleteSearchItem(selected.id);
      if (!success) {
        throw new Error('Delete returned no changed rows.');
      }

      Alert.alert('Item deleted', `${selected.item_name} was removed.`);
      clearForm();
      await loadItems();
    } catch (error) {
      console.error('Delete failed:', error);
      Alert.alert('Error', 'The item could not be deleted.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!selected) {
      Alert.alert('No item selected', 'Choose an inventory item to delete.');
      return;
    }

    Alert.alert('Delete item', `Delete "${selected.item_name}" permanently?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void performDelete();
        },
      },
    ]);
  };

  const isEditable = action === 'create' || action === 'update';

  const renderActionButton = () => {
    if (action === 'create') {
      return (
        <TouchableOpacity
          style={[
            styles.button,
            styles.createButton,
            saving && styles.disabled,
          ]}
          onPress={handleCreate}
          disabled={saving}
        >
          <Text style={styles.buttonText}>Create item</Text>
        </TouchableOpacity>
      );
    }

    if (action === 'update') {
      return (
        <TouchableOpacity
          style={[
            styles.button,
            styles.updateButton,
            (!selected || saving) && styles.disabled,
          ]}
          onPress={handleUpdate}
          disabled={!selected || saving}
        >
          <Text style={styles.buttonText}>Update item</Text>
        </TouchableOpacity>
      );
    }

    if (action === 'delete') {
      return (
        <TouchableOpacity
          style={[
            styles.button,
            styles.deleteButton,
            (!selected || saving) && styles.disabled,
          ]}
          onPress={handleDelete}
          disabled={!selected || saving}
        >
          <Text style={styles.buttonText}>Delete item</Text>
        </TouchableOpacity>
      );
    }

    return null;
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {action !== 'create' && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Choose an inventory item</Text>
            <TextInput
              style={styles.input}
              value={filter}
              onChangeText={setFilter}
              placeholder="Filter by name or tag"
              placeholderTextColor="#888"
            />

            <View style={styles.itemList}>
              {filteredItems.length === 0 ? (
                <Text style={styles.emptyText}>No inventory items found.</Text>
              ) : (
                filteredItems.map(item => (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      styles.itemRow,
                      selected?.id === item.id && styles.selectedRow,
                    ]}
                    onPress={() => selectItem(item)}
                  >
                    <View style={styles.itemMain}>
                      <Text style={styles.itemName}>{item.item_name}</Text>
                      <Text style={styles.itemDetail}>
                        Stock: {item.quantity} {String(item.unit || 'Piece')}
                      </Text>
                    </View>
                    <Text style={styles.itemPrice}>
                      ₹{Number(item.selling_price || 0).toFixed(2)}
                    </Text>
                  </TouchableOpacity>
                ))
              )}
            </View>
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            {action === 'create'
              ? 'Create item'
              : action === 'update'
              ? 'Update item'
              : 'Delete item'}
          </Text>

          {action !== 'create' && (
            <Text style={styles.selectionText}>
              {selected
                ? `Selected: ${selected.item_name}`
                : 'Select an item above to continue.'}
            </Text>
          )}

          <Text style={styles.label}>Item name</Text>
          <TextInput
            style={[styles.input, !isEditable && styles.readOnlyInput]}
            value={itemName}
            onChangeText={setItemName}
            placeholder="Enter item name"
            placeholderTextColor="#888"
            editable={isEditable}
          />
          <Text style={styles.label}>Search tags</Text>
          <TextInput
            style={[styles.input, !isEditable && styles.readOnlyInput]}
            value={searchTags}
            onChangeText={setSearchTags}
            placeholder="e.g. rice, grocery, 1 gram"
            placeholderTextColor="#888"
            editable={isEditable}
          />

          <Text style={styles.label}>Quantity</Text>
          <TextInput
            style={[styles.input, !isEditable && styles.readOnlyInput]}
            keyboardType="decimal-pad"
            value={quantity}
            onChangeText={setQuantity}
            placeholder="0"
            placeholderTextColor="#888"
            editable={isEditable}
          />
          {isEditable && isGramUnit && (
            <View style={styles.quickQuantityContainer}>
              <Text style={styles.quickQuantityLabel}>Quick quantity</Text>
              <View style={styles.quickQuantityButtons}>
                {gramQuantityOptions.map(amount => (
                  <TouchableOpacity
                    key={amount}
                    style={styles.quickQuantityButton}
                    onPress={() => setQuantity(String(amount))}
                  >
                    <Text style={styles.quickQuantityText}>{amount} g</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          <Text style={styles.label}>Selling price</Text>
          <TextInput
            style={[styles.input, !isEditable && styles.readOnlyInput]}
            keyboardType="decimal-pad"
            value={sellingPrice}
            onChangeText={setSellingPrice}
            placeholder="0.00"
            placeholderTextColor="#888"
            editable={isEditable}
          />

          <Text style={styles.label}>Purchase price</Text>
          <TextInput
            style={[styles.input, !isEditable && styles.readOnlyInput]}
            keyboardType="decimal-pad"
            value={purchasePrice}
            onChangeText={setPurchasePrice}
            placeholder="0.00"
            placeholderTextColor="#888"
            editable={isEditable}
          />

          <Text style={styles.label}>Unit</Text>
          <TouchableOpacity
            style={[
              styles.input,
              styles.unitSelector,
              !isEditable && styles.readOnlyInput,
            ]}
            onPress={() => setUnitPickerVisible(true)}
            disabled={!isEditable}
          >
            <Text style={styles.unitValue}>{unit}</Text>
            <Text style={styles.unitChevron}>⌄</Text>
          </TouchableOpacity>

          <View style={styles.actions}>
            {renderActionButton()}
            <TouchableOpacity
              style={[styles.button, styles.cancelButton]}
              onPress={() => {
                clearForm();
                onClose?.();
              }}
            >
              <Text style={styles.buttonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      <Modal
        visible={unitPickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setUnitPickerVisible(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          style={styles.modalOverlay}
          onPress={() => setUnitPickerVisible(false)}
        >
          <View style={styles.unitPicker}>
            <Text style={styles.unitPickerTitle}>Select unit</Text>
            {unitOptions.map(option => (
              <TouchableOpacity
                key={option}
                style={styles.unitOption}
                onPress={() => {
                  setUnit(option);
                  setUnitPickerVisible(false);
                }}
              >
                <Text style={styles.unitOptionText}>{option}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7fb',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 16,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 12,
  },
  selectionText: {
    color: '#6b7280',
    marginBottom: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginTop: 10,
    marginBottom: 6,
  },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 12,
    backgroundColor: '#fff',
    color: '#111827',
    fontSize: 15,
  },
  readOnlyInput: {
    backgroundColor: '#f3f4f6',
  },
  quickQuantityContainer: {
    marginTop: 8,
  },
  quickQuantityLabel: {
    color: '#6b7280',
    fontSize: 12,
    marginBottom: 6,
  },
  quickQuantityButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  quickQuantityButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: '#e8f2ff',
  },
  quickQuantityText: {
    color: '#007aff',
    fontSize: 12,
    fontWeight: '700',
  },
  unitSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  unitValue: {
    color: '#111827',
    fontSize: 15,
  },
  unitChevron: {
    color: '#6b7280',
    fontSize: 20,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  unitPicker: {
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
  },
  unitPickerTitle: {
    padding: 16,
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  unitOption: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#eef0f3',
  },
  unitOptionText: {
    color: '#111827',
    fontSize: 16,
  },
  itemList: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    overflow: 'hidden',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eef0f3',
  },
  selectedRow: {
    backgroundColor: '#e8f2ff',
  },
  itemMain: {
    flex: 1,
  },
  itemName: {
    fontWeight: '700',
    color: '#111827',
  },
  itemDetail: {
    color: '#6b7280',
    fontSize: 12,
    marginTop: 3,
  },
  itemPrice: {
    color: '#16a34a',
    fontWeight: '700',
  },
  emptyText: {
    textAlign: 'center',
    color: '#6b7280',
    padding: 18,
  },
  actions: {
    marginTop: 20,
    gap: 10,
  },
  button: {
    minHeight: 46,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  createButton: {
    backgroundColor: '#16a34a',
  },
  updateButton: {
    backgroundColor: '#f59e0b',
  },
  deleteButton: {
    backgroundColor: '#dc2626',
  },
  cancelButton: {
    backgroundColor: '#6b7280',
  },
  disabled: {
    opacity: 0.45,
  },
  buttonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },
});

export default EditItems;
