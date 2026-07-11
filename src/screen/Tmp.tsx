import React, { useEffect, useState } from 'react';
import { View, Text, Button } from 'react-native';
import { open } from '@op-engineering/op-sqlite';
import { setupDatabase } from '../../db/TableDefination';
import { addItem, viewItems } from '../../db/ItemOperations';

// 1. Open or create the database
// op-sqlite creates it automatically if it doesn't exist.
const db = open({ name: 'InventoryData.db' });

const Tmp = () => {
  const [dbStatus, setDbStatus] = useState('Initializing...');
  useEffect(() => {
    setupDatabase();
  }, []);

  const viewTables = async () => {
    try {
      // 1. Get all table names (ignoring internal sqlite tables)
      const tablesResult = await db.executeSync(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';",
      );

      const tables = tablesResult.rows || [];
      console.log(`Found ${tables.length} tables in the database.`);

      // 2. Loop through each table to get its column structure
      for (const table of tables) {
        const tableName = table.name;

        // PRAGMA table_info returns the columns, data types, and primary key info
        const structureResult = await db.executeSync(
          `PRAGMA table_info(${tableName});`,
        );

        console.log(`\n--- Structure for table: ${tableName} ---`);
        console.log(JSON.stringify(structureResult.rows, null, 2));
      }
    } catch (error) {
      console.error('Error fetching tables and structures:', error);
    }
  };

  return (
    <View
      style={{
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        gap: 20,
      }}
    >
      <Text>{dbStatus}</Text>

      <Button
        title="Add Sample Item"
        onPress={() =>
          addItem({
            data: {
                item_name: 'Wireless Mouse',
                quantity: 50,
                purchase_price: 10.5,
                selling_price: 25.99,
                search_tags: 'mouse, tech, clicker', // Since we added this column!
            },
          })
        }
      />

      <Button
        title="Print Items to Console"
        onPress={viewItems}
        color="green"
      />
      <Button
        title="Print Tables to Console"
        onPress={viewTables}
        color="green"
      />
    </View>
  );
};

export default Tmp;
