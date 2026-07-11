import React, { useEffect, useState } from 'react';
import { Button, Text, View } from 'react-native';
import { open } from '@op-engineering/op-sqlite';

import { addItem, viewItems } from '../../db/ItemOperations';
import { setupDatabase, Unit } from '../../db/TableDefination';

const db = open({ name: 'InventoryData.db' });

const Tmp = () => {
  const [dbStatus, setDbStatus] = useState('Initializing...');

  useEffect(() => {
    const initialize = async () => {
      const success = await setupDatabase();
      setDbStatus(success ? 'Database ready' : 'Database failed');
    };
    void initialize();
  }, []);

  const viewTables = async () => {
    try {
      const tablesResult = db.executeSync(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';",
      );
      const tables = (tablesResult.rows || []) as Array<{ name: string }>;

      for (const table of tables) {
        const structureResult = db.executeSync(
          `PRAGMA table_info(${table.name});`,
        );
        console.log(`Structure for ${table.name}:`, structureResult.rows);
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
        onPress={() => {
          void addItem({
            data: {
              item_name: 'Wireless Mouse',
              quantity: 50,
              purchase_price: 10.5,
              selling_price: 25.99,
              search_tags: 'mouse, tech, clicker',
              unit: Unit.Piece,
            },
          });
        }}
      />
      <Button
        title="Print Items to Console"
        onPress={() => {
          void viewItems().then(console.log);
        }}
        color="green"
      />
      <Button title="Print Tables to Console" onPress={viewTables} color="green" />
    </View>
  );
};

export default Tmp;
