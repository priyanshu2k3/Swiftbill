import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Text,
} from 'react-native';
import type { Item } from '../../db/TableDefination';

interface SearchBarProps {
  onSearch: (keyword: string) => void;
  onSelectItem: (item: Item) => void;
  searchResults: Item[];
}

const SearchBar: React.FC<SearchBarProps> = ({
  onSearch,
  onSelectItem,
  searchResults,
}) => {
  const [query, setQuery] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const isFirstRender = useRef(true);
  const selectionInProgress = useRef(false);

  useEffect(() => {
    // Skip the initial render
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    // If the query is empty due to a selection, do not clear the current selection.
    if (query.trim() === '') {
      setShowDropdown(false);
      if (selectionInProgress.current) {
        selectionInProgress.current = false;
        return;
      }
      onSearch('');
      return;
    }

    const delayDebounceFn = setTimeout(() => {
      if (selectionInProgress.current) {
        selectionInProgress.current = false;
        return;
      }
      onSearch(query);
      setShowDropdown(true);
    }, 800);

    return () => clearTimeout(delayDebounceFn);
  }, [query, onSearch]);

  const handleTextChange = (text: string) => {
    selectionInProgress.current = false;
    setQuery(text);
    if (text.trim() === '') {
      setShowDropdown(false);
    }
  };

  const handleSelectItem = (item: Item) => {
    // Mark selection as in progress to prevent triggering search after item is selected
    selectionInProgress.current = true;
    setQuery(item.item_name);
    setShowDropdown(false);
    onSelectItem(item);
  };

  const renderDropdownItem = ({ item }: { item: Item }) => (
    <TouchableOpacity
      style={styles.dropdownItem}
      onPress={() => handleSelectItem(item)}
    >
      <View style={styles.dropdownItemContent}>
        <Text style={styles.dropdownItemName} numberOfLines={1}>
          {item.item_name}
        </Text>
        <Text style={styles.dropdownItemDetail}>
          Qty: {item.quantity} | ₹{item.selling_price}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.searchContainer}>
      <View style={styles.container}>
        <TextInput
          autoFocus={false}
          style={styles.input}
          placeholder="Search for products or SKUs..."
          placeholderTextColor="#888"
          value={query}
          onChangeText={handleTextChange}
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode={query ? 'always' : 'never'}
        />
      </View>

      {/* Dropdown Results */}
      {showDropdown && query.trim() !== '' && (
        <View style={styles.dropdownContainer}>
          {searchResults && searchResults.length > 0 ? (
            <FlatList
              data={searchResults}
              keyExtractor={(item: Item) => String(item.id)}
              renderItem={renderDropdownItem}
              scrollEnabled={searchResults.length > 4}
              style={searchResults.length > 4 ? styles.expandedList : undefined}
              ListEmptyComponent={
                <View style={styles.emptyState}>
                  <Text style={styles.emptyText}>No items found</Text>
                </View>
              }
            />
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>No items matching "{query}"</Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  searchContainer: {
    position: 'relative',
    width: '100%',
    zIndex: 1000,
  },
  container: {
    paddingVertical: 10,
    paddingHorizontal: 15,
    backgroundColor: '#ffffff',
  },
  input: {
    backgroundColor: '#f1f1f1',
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    fontSize: 16,
    color: '#333',
  },
  dropdownContainer: {
    position: 'absolute',
    top: 60,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    maxHeight: 250,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5,
    zIndex: 1001,
  },
  dropdownItem: {
    paddingVertical: 12,
    paddingHorizontal: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f2f2f2',
  },
  dropdownItemContent: {
    gap: 4,
  },
  dropdownItemName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#222',
  },
  dropdownItemDetail: {
    fontSize: 12,
    color: '#666',
  },
  emptyState: {
    paddingVertical: 20,
    paddingHorizontal: 15,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
  expandedList: {
    maxHeight: 200,
  },
});

export default SearchBar;