import React, { useEffect, useState } from 'react';
import {
  Text,
  View,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Button,
  Alert,
} from 'react-native';
import { Item } from '../../db/TableDefination.ts';
import PasswordGate from '../components/PasswordGate.tsx';

type AddItemsProps = {
  selectedItem?: Item | null;
};

function AddItems({ selectedItem }: AddItemsProps) {
  // 1. The Cart State Array
  // This holds all the finalized items ready for billing
  const [cart, setCart] = useState<Omit<Item, 'date_added' | 'search_tags'>[]>(
    [],
  );

  // Form State (Used for displaying AND editing the found item)
  const [itemId, setItemId] = useState(-99);
  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [sellingRate, setSellingRate] = useState(0.0);
  const [purchasePrice, setPurchasePrice] = useState(0.0);
  const [unit, setUnit] = useState('');

  // Clear Form Helper
  const clearForm = () => {
    setItemId(-99);
    setItemName('');
    setQuantity(1);
    setSellingRate(0.0);
    setPurchasePrice(0.0);
    setUnit('');
  };

  // When a selectedItem prop changes (coming from the header search), populate the form
  useEffect(() => {
    if (selectedItem) {
      setItemId(selectedItem.id);
      setItemName(selectedItem.item_name || '');
      setQuantity(1);
      setSellingRate(selectedItem.selling_price || 0.0);
      setPurchasePrice(selectedItem.purchase_price || 0.0);
      setUnit((selectedItem as any).unit || '');
    }
  }, [selectedItem]);

  // 2. Add to Cart Handler
  const handleAddToCart = () => {
    if (!itemName) {
      Alert.alert(
        'Missing Info',
        'Please search for or enter an item name first.',
      );
      return;
    }

    // Construct the item object from the current editable state
    const newItemForCart: Omit<Item, 'date_added' | 'search_tags'> = {
      id: itemId || Math.random(),
      item_name: itemName,
      quantity: Number(quantity) || 1,
      selling_price: Number(sellingRate) || 0,
      purchase_price: Number(purchasePrice) || 0,
      unit: unit as any,
    };

    // Push to the array and log it
    setCart(prevCart => [...prevCart, newItemForCart]);
    console.log('Current Cart State:', [...cart, newItemForCart]);

    // Reset the UI for the next scan/search
    Alert.alert('Success', `${itemName} added to cart!`);
    clearForm();
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior="padding">
      {/* Editable Form Fields */}
      <View style={styles.formGroup}>
        <Text style={styles.label}>Item Name</Text>
        <TextInput
          style={styles.input}
          value={itemName}
          onChangeText={setItemName}
        />

        <Text style={styles.label}>Quantity</Text>
        <TextInput
          style={styles.input}
          keyboardType="numeric"
          value={quantity === 0 ? '' : String(quantity)} // Shows blank instead of 0 when typing, keeps TS happy
          onChangeText={text => {
            const parsed = parseInt(text, 10);
            setQuantity(isNaN(parsed) ? 0 : parsed); // Saves 0 if the field is cleared
          }}
        />

        <Text style={styles.label}>Selling Rate</Text>
        <TextInput
          style={styles.input}
          keyboardType="numeric"
          value={sellingRate === 0 ? '' : String(sellingRate)} // Shows blank instead of 0 when typing, keeps TS happy
          onChangeText={text => {
            const parsed = parseInt(text, 10);
            setSellingRate(isNaN(parsed) ? 0 : parsed); // Saves 0 if the field is cleared
          }}
        />

        <Text style={styles.label}>Unit of Measurement</Text>
        <TextInput
          style={styles.input}
          value={unit}
          onChangeText={setUnit}
          placeholder="e.g., Kg, Piece"
        />
        <Text style={styles.label}>Purchase Price</Text>
        <TextInput
          style={styles.input}
          keyboardType="numeric"
          value={purchasePrice === 0 ? '' : String(purchasePrice)} // Shows blank instead of 0 when typing, keeps TS happy
          onChangeText={text => {
            const parsed = parseInt(text, 10);
            setPurchasePrice(isNaN(parsed) ? 0 : parsed); // Saves 0 if the field is cleared
          }}
        />
      <PasswordGate label="👁️ Show Purchase Price">
        <Text style={styles.label}>Purchase Price</Text>
        <TextInput
          style={styles.input}
          keyboardType="numeric"
          value={purchasePrice === 0 ? '' : String(purchasePrice)}
          onChangeText={text => {
            const parsed = parseInt(text, 10);
            setPurchasePrice(isNaN(parsed) ? 0 : parsed);
          }}
        />
      </PasswordGate>
        {/* Action Button to push data to the cart state */}
        <View style={styles.buttonContainer}>
          <Button
            title="Add to Cart"
            onPress={handleAddToCart}
            color="#34C759"
          />
        </View>
      </View>


    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  searchContainer: {
    zIndex: 1,
  },
  formGroup: {
    padding: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 5,
  },
  input: {
    height: 45,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    marginBottom: 15,
    fontSize: 16,
    backgroundColor: '#fff',
    color: '#000',
  },
  buttonContainer: {
    marginTop: 20,
  },
});

export default AddItems;
