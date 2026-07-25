import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  pick,
  keepLocalCopy,
  isErrorWithCode,
  errorCodes,
} from '@react-native-documents/picker';
import {
  ActivityIndicator,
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

import type { Item } from '../../db/TableDefination';
import { getAllItems, viewSearchItem } from '../../db/ItemOperations';
import {
  checkoutSale,
  type CartItem,
  type CheckoutResult,
  type SaleLine,
} from '../../db/SalesOperations';
import PasswordGate from '../components/PasswordGate';
import { printInvoice } from '../services/InvoicePrinter';
import { readBillFile, type BillEntry } from '../services/BillFile';

const money = (value: number) => `₹${value.toFixed(2)}`;
const gramQuantityOptions = [100, 200, 250, 500, 1000];

const formatDate = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
};

type AddItemsProps = {
  repeatSaleLines?: SaleLine[] | null;
  incomingBillUri?: string | null;
  importRequest?: number;
};

function AddItems({ repeatSaleLines = null, incomingBillUri, importRequest = 0 }: AddItemsProps) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [itemId, setItemId] = useState<number | null>(null);
  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [sellingRate, setSellingRate] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [unit, setUnit] = useState('Piece');
  const [availableQuantity, setAvailableQuantity] = useState(0);
  const [checkingOut, setCheckingOut] = useState(false);
  const [receipt, setReceipt] = useState<CheckoutResult | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [customerNameModalVisible, setCustomerNameModalVisible] =
    useState(false);
  const [billReview, setBillReview] = useState<BillEntry[] | null>(null);
  const [billCustomer, setBillCustomer] = useState('');
  const [searchResults, setSearchResults] = useState<Item[]>([]);
  const [editingCartItemId, setEditingCartItemId] = useState<number | null>(
    null,
  );
  const searchRequestId = useRef(0);
  const itemNameInputRef = useRef<TextInput>(null);
  const quantityInputRef = useRef<TextInput>(null);
  const sellingRateInputRef = useRef<TextInput>(null);
  const scrollViewRef = useRef<ScrollView>(null);

  const focusInputAtTop = (inputRef: React.RefObject<TextInput | null>) => {
    scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const cartTotal = useMemo(
    () =>
      Number(
        cart
          .reduce((sum, item) => sum + item.quantity * item.unit_price, 0)
          .toFixed(2),
      ),
    [cart],
  );

  const cartQuantity = useMemo(
    () => Number(cart.reduce((sum, item) => sum + item.quantity, 0).toFixed(3)),
    [cart],
  );

  const isGramUnit = ['gram', 'grams', 'gm'].includes(
    unit.trim().toLowerCase(),
  );

  const clearForm = () => {
    setItemId(null);
    setItemName('');
    setQuantity('1');
    setSellingRate('');
    setPurchasePrice('');
    setUnit('Piece');
    setAvailableQuantity(0);
    setSearchResults([]);
    setEditingCartItemId(null);
  };

  const importBillFromUri = async (uri: string, fileName = 'import.bill') => {
    const localCopy = await keepLocalCopy({ files: [{ uri, fileName }], destination: 'cachesDirectory' });
    const copied = localCopy[0];
    if (copied.status !== 'success') throw new Error(copied.copyError ?? 'Unable to copy the selected .bill file.');
    const bill = await readBillFile(copied.localUri);
    setBillCustomer(bill.customerName);
    setBillReview(bill.entries);
  };

  const importBill = async () => {
    try {
      const [picked] = await pick({
        allowMultiSelection: false,
        type: ['application/octet-stream', 'application/json'],
      });

      if (!picked.name?.toLowerCase().endsWith('.bill')) {
        throw new Error('Select a .bill file.');
      }

      await importBillFromUri(picked.uri, picked.name ?? 'import.bill');
    } catch (error) {
      if (
        !isErrorWithCode(error) ||
        error.code !== errorCodes.OPERATION_CANCELED
      ) {
        Alert.alert(
          'Import failed',
          error instanceof Error
            ? error.message
            : 'Unable to import the .bill file.',
        );
      }
    }
  };

  useEffect(() => {
    if (incomingBillUri) void importBillFromUri(incomingBillUri).catch(error =>
      Alert.alert('Import failed', error instanceof Error ? error.message : 'Unable to import the .bill file.'),
    );
  }, [incomingBillUri]);

  useEffect(() => {
    if (importRequest > 0) void importBill();
  }, [importRequest]);

  const addImportedEntriesToCart = (entries: BillEntry[]) => {
    setCart(current => entries.reduce<CartItem[]>((updatedCart, entry) => {
      const importedCartItem: CartItem = { item_id: Number(entry.item.id), item_name: entry.item.item_name, quantity: entry.quantity, unit: String(entry.item.unit || 'Piece'), unit_price: Number(entry.item.selling_price || 0), available_quantity: Number(entry.item.quantity || 0) };
      const existing = updatedCart.find(item => item.item_id === importedCartItem.item_id);
      if (!existing) return [...updatedCart, importedCartItem];
      return updatedCart.map(item => item.item_id === importedCartItem.item_id ? { ...item, quantity: item.quantity + importedCartItem.quantity, unit: importedCartItem.unit, unit_price: importedCartItem.unit_price, available_quantity: importedCartItem.available_quantity } : item);
    }, current));
  };

  const finishBillReview = () => {
    if (billReview) addImportedEntriesToCart(billReview);
    setBillReview(null);
    if (billCustomer) setCustomerName(billCustomer);
  };

  useEffect(() => {
    if (!repeatSaleLines) {
      return;
    }

    const repeatSale = async () => {
      const inventoryItems = await getAllItems();
      const inventoryById = new Map(
        inventoryItems.map(item => [item.id, item]),
      );
      const repeatCart = repeatSaleLines.flatMap(line => {
        const inventoryItem = inventoryById.get(line.item_id);
        if (!inventoryItem) {
          return [];
        }

        return [
          {
            item_id: inventoryItem.id,
            item_name: inventoryItem.item_name,
            quantity: line.quantity,
            unit: String(inventoryItem.unit || 'Piece'),
            unit_price: line.unit_price,
            available_quantity: inventoryItem.quantity,
          },
        ];
      });

      setCart(repeatCart);
      clearForm();

      if (repeatCart.length !== repeatSaleLines.length) {
        Alert.alert(
          'Some items unavailable',
          'Items no longer in inventory were not added to the new bill.',
        );
      }
    };

    void repeatSale();
  }, [repeatSaleLines]);

  const handleItemNameChange = async (value: string) => {
    setItemName(value);
    setItemId(null);
    setAvailableQuantity(0);
    setEditingCartItemId(null);

    const requestId = ++searchRequestId.current;
    if (!value.trim()) {
      setSearchResults([]);
      return;
    }

    try {
      const results = await viewSearchItem(value);
      if (requestId === searchRequestId.current) {
        setSearchResults(results);
      }
    } catch (error) {
      console.error('Item search failed:', error);
      if (requestId === searchRequestId.current) {
        setSearchResults([]);
      }
    }
  };

  const selectItem = (item: Item) => {
    searchRequestId.current += 1;
    setItemId(item.id);
    setItemName(item.item_name || '');
    setQuantity('1');
    setSellingRate(String(item.selling_price ?? 0));
    setPurchasePrice(String(item.purchase_price ?? 0));
    setUnit(String(item.unit || 'Piece'));
    setAvailableQuantity(Number(item.quantity || 0));
    setSearchResults([]);
    focusInputAtTop(quantityInputRef);
  };

  const handleAddToCart = () => {
    const parsedQuantity = Number(quantity);
    const parsedSellingRate = Number(sellingRate);

    if (!itemId || !itemName.trim()) {
      Alert.alert('Select an item', 'Search for an inventory item first.');
      return;
    }

    if (!Number.isFinite(parsedQuantity) || parsedQuantity <= 0) {
      Alert.alert('Invalid quantity', 'Quantity must be greater than zero.');
      return;
    }

    if (!Number.isFinite(parsedSellingRate) || parsedSellingRate < 0) {
      Alert.alert('Invalid price', 'Selling price cannot be negative.');
      return;
    }

    const existing = cart.find(item => item.item_id === itemId);
    const isEditingCurrentItem = editingCartItemId === itemId;
    const combinedQuantity = isEditingCurrentItem
      ? parsedQuantity
      : (existing?.quantity || 0) + parsedQuantity;

    if (combinedQuantity > availableQuantity) {
      Alert.alert(
        'Insufficient stock',
        `Only ${availableQuantity} ${unit} is available. The cart would contain ${combinedQuantity}.`,
      );
      return;
    }

    setCart(previous => {
      if (isEditingCurrentItem) {
        return previous.map(item =>
          item.item_id === itemId
            ? {
                ...item,
                quantity: parsedQuantity,
                unit_price: parsedSellingRate,
                available_quantity: availableQuantity,
              }
            : item,
        );
      }

      if (existing) {
        return previous.map(item =>
          item.item_id === itemId
            ? {
                ...item,
                quantity: combinedQuantity,
                unit_price: parsedSellingRate,
                available_quantity: availableQuantity,
              }
            : item,
        );
      }

      return [
        ...previous,
        {
          item_id: itemId,
          item_name: itemName.trim(),
          quantity: parsedQuantity,
          unit: unit || 'Piece',
          unit_price: parsedSellingRate,
          available_quantity: availableQuantity,
        },
      ];
    });

    clearForm();
    itemNameInputRef.current?.focus();
  };

  const removeFromCart = (itemIdToRemove: number) => {
    setCart(previous =>
      previous.filter(item => item.item_id !== itemIdToRemove),
    );
  };

  const editCartItem = (cartItem: CartItem) => {
    searchRequestId.current += 1;
    setItemId(cartItem.item_id);
    setItemName(cartItem.item_name);
    setQuantity(String(cartItem.quantity));
    setSellingRate(String(cartItem.unit_price));
    setUnit(cartItem.unit);
    setAvailableQuantity(cartItem.available_quantity);
    setSearchResults([]);
    setEditingCartItemId(cartItem.item_id);
    focusInputAtTop(quantityInputRef);
  };

  const changeCartQuantity = (itemIdToChange: number, delta: number) => {
    setCart(previous =>
      previous
        .map(item => {
          if (item.item_id !== itemIdToChange) {
            return item;
          }

          const nextQuantity = Number((item.quantity + delta).toFixed(3));
          if (nextQuantity <= 0) {
            return null;
          }

          if (nextQuantity > item.available_quantity) {
            Alert.alert(
              'Insufficient stock',
              `Only ${item.available_quantity} ${item.unit} is available.`,
            );
            return item;
          }

          return { ...item, quantity: nextQuantity };
        })
        .filter((item): item is CartItem => item !== null),
    );
  };

  const performCheckout = async (savedCustomerName = customerName) => {
    setCheckingOut(true);
    try {
      const completedSale = await checkoutSale(cart, savedCustomerName);
      setReceipt(completedSale);
      setCart([]);
      setCustomerName('');
      clearForm();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Checkout could not be completed.';
      Alert.alert('Checkout failed', message);
    } finally {
      setCheckingOut(false);
    }
  };

  const handleCheckout = () => {
    if (cart.length === 0) {
      Alert.alert('Empty cart', 'Add at least one item before checkout.');
      return;
    }

    setCustomerNameModalVisible(true);
  };

  const submitCustomerName = () => {
    setCustomerNameModalVisible(false);
    void performCheckout();
  };

  const skipCustomerDetails = () => {
    setCustomerNameModalVisible(false);
    setCustomerName('');
    void performCheckout('');
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Add item to bill</Text>
          {/* <Text style={styles.helperText}>
             Stock: {availableQuantity}{' '}
            {unit}
          </Text> */}

          <Text style={styles.label}>Item name</Text>
          <TextInput
            ref={itemNameInputRef}
            style={styles.input}
            value={itemName}
            onChangeText={value => {
              void handleItemNameChange(value);
            }}
            autoFocus
            placeholder="Search inventory by item name"
            placeholderTextColor="#888"
          />
          {searchResults.length > 0 && (
            <View style={styles.searchResults}>
              {searchResults.map(item => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.searchResultRow}
                  onPress={() => selectItem(item)}
                >
                  <View style={styles.cartMain}>
                    <Text style={styles.cartName}>{item.item_name}</Text>
                    <Text style={styles.cartDetail}>
                      Stock: {item.quantity} {String(item.unit || 'Piece')}
                    </Text>
                  </View>
                  <Text style={styles.searchResultPrice}>
                    {money(Number(item.selling_price || 0))}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          <Text style={styles.label}>Quantity</Text>
          <TextInput
            ref={quantityInputRef}
            style={styles.input}
            keyboardType="decimal-pad"
            value={quantity}
            onChangeText={setQuantity}
            placeholder="1"
            placeholderTextColor="#888"
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => focusInputAtTop(sellingRateInputRef)}
          />
          {isGramUnit && (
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

          <Text style={styles.label}>Selling rate</Text>
          <TextInput
            ref={sellingRateInputRef}
            style={styles.input}
            keyboardType="decimal-pad"
            value={sellingRate}
            onChangeText={setSellingRate}
            placeholder="0.00"
            placeholderTextColor="#888"
            returnKeyType="done"
            onSubmitEditing={handleAddToCart}
          />

          <Text style={styles.label}>Unit</Text>
          <TextInput
            style={[styles.input, styles.readOnlyInput]}
            value={unit}
            editable={false}
          />

          <PasswordGate label="👁️ Show Purchase Price">
            <Text style={styles.label}>Purchase price</Text>
            <TextInput
              style={[styles.input, styles.readOnlyInput]}
              keyboardType="decimal-pad"
              value={purchasePrice}
              editable={false}
            />
          </PasswordGate>

          <TouchableOpacity style={styles.addButton} onPress={handleAddToCart}>
            <Text style={styles.primaryButtonText}>
              {editingCartItemId ? 'Update cart item' : 'Add to cart'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>Current bill</Text>
            <Text style={styles.itemCount}>{cart.length} lines</Text>
          </View>

          {cart.length === 0 ? (
            <Text style={styles.emptyText}>No items have been added.</Text>
          ) : (
            cart.map(item => (
              <View key={item.item_id} style={styles.cartRow}>
                <View style={styles.cartMain}>
                  <Text style={styles.cartName}>{item.item_name}</Text>
                  <Text style={styles.cartDetail}>
                    {item.quantity} {item.unit} × {money(item.unit_price)}
                  </Text>
                </View>

                <View style={styles.quantityControls}>
                  <TouchableOpacity
                    style={styles.smallButton}
                    onPress={() => changeCartQuantity(item.item_id, -1)}
                  >
                    <Text style={styles.smallButtonText}>−</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.smallButton}
                    onPress={() => changeCartQuantity(item.item_id, 1)}
                  >
                    <Text style={styles.smallButtonText}>+</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.cartRight}>
                  <Text style={styles.lineTotal}>
                    {money(item.quantity * item.unit_price)}
                  </Text>
                  <TouchableOpacity onPress={() => editCartItem(item)}>
                    <Text style={styles.editText}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => removeFromCart(item.item_id)}
                  >
                    <Text style={styles.removeText}>Remove</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}

          <View style={styles.totalBox}>
            <View style={styles.rowBetween}>
              <Text style={styles.totalLabel}>Total quantity</Text>
              <Text style={styles.totalValue}>{cartQuantity}</Text>
            </View>
            <View style={styles.rowBetween}>
              <Text style={styles.grandTotalLabel}>Grand total</Text>
              <Text style={styles.grandTotalValue}>{money(cartTotal)}</Text>
            </View>
          </View>

          <TouchableOpacity
            style={[
              styles.checkoutButton,
              (cart.length === 0 || checkingOut) && styles.disabledButton,
            ]}
            onPress={handleCheckout}
            disabled={cart.length === 0 || checkingOut}
          >
            {checkingOut ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryButtonText}>
                Checkout and create invoice
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      <Modal
        visible={Boolean(billReview)}
        animationType="slide"
        onRequestClose={() => setBillReview(null)}
      >
        <View style={styles.billReviewScreen}>
          <Text style={styles.sectionTitle}>Review imported bill</Text>
          <Text style={styles.helperText}>
            Delete any items you do not want, then continue to add the rest to the bill.
          </Text>
          <ScrollView>
            {billReview?.map(entry => (
              <BillReviewRow
                key={entry.item.id}
                entry={entry}
                onRemove={() =>
                  setBillReview(
                    current =>
                      current?.filter(
                        value => value.item.id !== entry.item.id,
                      ) || null,
                  )
                }
              />
            ))}
          </ScrollView>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={finishBillReview}
          >
            <Text style={styles.primaryButtonText}>Done — go to billing</Text>
          </TouchableOpacity>
        </View>
      </Modal>

      <Modal
        visible={customerNameModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCustomerNameModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.customerNameCard}>
            <Text style={styles.receiptTitle}>Customer details</Text>
            <Text style={styles.helperText}>
              Name or phone number is optional. Skip to generate the invoice
              now.
            </Text>
            <TextInput
              style={styles.customerNameInput}
              value={customerName}
              onChangeText={setCustomerName}
              placeholder="Enter name or phone number (optional)"
              autoFocus
              returnKeyType="done"
              onSubmitEditing={submitCustomerName}
            />
            <View style={styles.customerNameActions}>
              <TouchableOpacity
                style={styles.customerNameCancel}
                onPress={() => setCustomerNameModalVisible(false)}
              >
                <Text style={styles.customerNameCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.skipButton}
                onPress={skipCustomerDetails}
              >
                <Text style={styles.skipButtonText}>Skip</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={submitCustomerName}
              >
                <Text style={styles.primaryButtonText}>Create invoice</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={Boolean(receipt)}
        animationType="slide"
        transparent
        onRequestClose={() => setReceipt(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.receiptCard}>
            <ScrollView contentContainerStyle={styles.receiptContent}>
              <Text style={styles.receiptTitle}>Swiftbill Invoice</Text>
              <Text style={styles.invoiceNumber}>
                {receipt?.invoice_number}
              </Text>
              <Text style={styles.historyDate}>
                Customer: {receipt?.customer_name}
              </Text>
              <Text style={styles.historyDate}>
                {receipt ? formatDate(receipt.created_at) : ''}
              </Text>

              <View style={styles.receiptDivider} />

              {receipt?.lines.map((line, index) => (
                <View
                  key={`${line.item_id}-${index}`}
                  style={styles.receiptLine}
                >
                  <View style={styles.cartMain}>
                    <Text style={styles.cartName}>{line.item_name}</Text>
                    <Text style={styles.cartDetail}>
                      {line.quantity} {line.unit} × {money(line.unit_price)}
                    </Text>
                  </View>
                  <Text style={styles.lineTotal}>{money(line.line_total)}</Text>
                </View>
              ))}

              <View style={styles.receiptDivider} />
              <View style={styles.rowBetween}>
                <Text style={styles.grandTotalLabel}>Total</Text>
                <Text style={styles.grandTotalValue}>
                  {money(receipt?.total_amount || 0)}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setReceipt(null)}
              >
                <Text style={styles.primaryButtonText}>Close invoice</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.printButton}
                onPress={() => {
                  if (receipt) {
                    void printInvoice(receipt).catch(error =>
                      Alert.alert(
                        'Print failed',
                        error instanceof Error
                          ? error.message
                          : 'Unable to open the print dialog.',
                      ),
                    );
                  }
                }}
              >
                <Text style={styles.primaryButtonText}>Print invoice</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

function BillReviewRow({
  entry,
  onRemove,
}: {
  entry: BillEntry;
  onRemove: () => void;
}) {
  return (
    <View style={styles.billRow}>
      <View style={styles.billRowContent}>
        <Text style={styles.cartName}>{entry.item.item_name}</Text>
        <Text style={styles.cartDetail}>
          {entry.quantity} {entry.item.unit} ×{' '}
          {money(Number(entry.item.selling_price || 0))}
        </Text>
      </View>
      <TouchableOpacity onPress={onRemove} style={styles.billDeleteButton}>
        <Text style={styles.billDeleteText}>Delete</Text>
      </TouchableOpacity>
    </View>
  );
}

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
    marginBottom: 6,
  },
  helperText: {
    color: '#6b7280',
    marginBottom: 14,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 6,
    marginTop: 8,
  },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 12,
    backgroundColor: '#fff',
    color: '#111827',
    fontSize: 16,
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
  searchResults: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    overflow: 'hidden',
  },
  searchResultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eef0f3',
  },
  searchResultPrice: {
    color: '#16a34a',
    fontWeight: '700',
  },
  addButton: {
    marginTop: 18,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    backgroundColor: '#16a34a',
  },
  checkoutButton: {
    marginTop: 16,
    minHeight: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#007AFF',
  },
  closeButton: {
    marginTop: 22,
    paddingVertical: 13,
    borderRadius: 8,
    alignItems: 'center',
    backgroundColor: '#007AFF',
  },
  disabledButton: {
    opacity: 0.45,
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemCount: {
    color: '#6b7280',
    fontSize: 13,
  },
  emptyText: {
    paddingVertical: 18,
    color: '#6b7280',
    textAlign: 'center',
  },
  cartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eef0f3',
    gap: 8,
  },
  cartMain: {
    flex: 1,
  },
  cartName: {
    color: '#111827',
    fontWeight: '600',
  },
  cartDetail: {
    color: '#6b7280',
    fontSize: 12,
    marginTop: 3,
  },
  importButton: {
    backgroundColor: '#eff6ff',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    alignItems: 'center',
  },
  importButtonText: { color: '#1d4ed8', fontWeight: '800' },
  billReviewScreen: { flex: 1, padding: 20, backgroundColor: '#f5f7fb' },
  billRow: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 10,
    marginVertical: 5,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  billRowContent: { flex: 1 },
  billDeleteButton: { alignSelf: 'flex-end', marginTop: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 7, backgroundColor: '#fee2e2' },
  billDeleteText: { color: '#b91c1c', fontWeight: '700' },
  cartRight: {
    alignItems: 'flex-end',
  },
  lineTotal: {
    color: '#111827',
    fontWeight: '700',
  },
  removeText: {
    color: '#dc2626',
    fontSize: 12,
    marginTop: 5,
  },
  editText: {
    color: '#007aff',
    fontSize: 12,
    marginTop: 5,
  },
  quantityControls: {
    flexDirection: 'row',
    gap: 5,
  },
  smallButton: {
    width: 30,
    height: 30,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e5e7eb',
  },
  smallButtonText: {
    fontSize: 19,
    color: '#111827',
  },
  totalBox: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#d1d5db',
    gap: 10,
  },
  totalLabel: {
    color: '#6b7280',
  },
  totalValue: {
    color: '#111827',
    fontWeight: '600',
  },
  grandTotalLabel: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
  },
  grandTotalValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#16a34a',
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eef0f3',
  },
  invoiceNumber: {
    color: '#111827',
    fontWeight: '700',
  },
  customerNameCard: {
    width: '88%',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
  },
  customerNameInput: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#111827',
    marginTop: 12,
  },
  customerNameActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 12,
    marginTop: 16,
  },
  customerNameCancel: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  customerNameCancelText: {
    color: '#374151',
    fontWeight: '700',
  },
  skipButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#f3f4f6',
  },
  skipButtonText: {
    color: '#374151',
    fontWeight: '800',
  },
  historyDate: {
    color: '#6b7280',
    fontSize: 12,
    marginTop: 3,
  },
  historyAmount: {
    color: '#16a34a',
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  receiptCard: {
    maxHeight: '85%',
    backgroundColor: '#fff',
    borderRadius: 14,
  },
  receiptContent: {
    padding: 20,
  },
  receiptTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 6,
  },
  receiptDivider: {
    height: 1,
    backgroundColor: '#d1d5db',
    marginVertical: 16,
  },
  receiptLine: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
  },
  printButton: {
    backgroundColor: '#2563eb',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 10,
  },
});

export default AddItems;
