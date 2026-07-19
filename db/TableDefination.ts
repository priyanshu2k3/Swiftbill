import { open } from '@op-engineering/op-sqlite';

const db = open({ name: 'InventoryData.db' });

export enum Unit {
  Gram = 'Gram',
  Litre = 'Litre',
  Piece = 'Piece',
  Box = 'Box',
  Packet = 'Packet',
  Chain = 'Chain',
}

export interface Item {
  id: number;
  item_name: string;
  search_tags: string | null;
  quantity: number;
  purchase_price: number;
  selling_price: number;
  date_added: string | null;
  unit: Unit | string;
}

type SQLiteRow = Record<string, unknown>;

const getTableColumns = (tableName: string): Set<string> => {
  const result = db.executeSync(`PRAGMA table_info(${tableName});`);
  const rows = (result.rows || []) as SQLiteRow[];

  return new Set(
    rows
      .map(row => String(row.name || ''))
      .filter(Boolean),
  );
};

const addMissingItemColumns = () => {
  const columns = getTableColumns('Items');
  const migrations: Array<[string, string]> = [
    ['search_tags', 'ALTER TABLE Items ADD COLUMN search_tags TEXT'],
    ['quantity', 'ALTER TABLE Items ADD COLUMN quantity REAL DEFAULT 0'],
    [
      'purchase_price',
      'ALTER TABLE Items ADD COLUMN purchase_price REAL DEFAULT 0',
    ],
    [
      'selling_price',
      'ALTER TABLE Items ADD COLUMN selling_price REAL DEFAULT 0',
    ],
    [
      'unit',
      "ALTER TABLE Items ADD COLUMN unit TEXT NOT NULL DEFAULT 'Piece'",
    ],
    ['date_added', 'ALTER TABLE Items ADD COLUMN date_added TEXT'],
  ];

  migrations.forEach(([columnName, query]) => {
    if (!columns.has(columnName)) {
      db.executeSync(query);
      console.log(`Database migration applied: Items.${columnName}`);
    }
  });

  // Older rows should always have a usable unit value after migration.
  db.executeSync(
    "UPDATE Items SET unit = 'Piece' WHERE unit IS NULL OR TRIM(unit) = ''",
  );
};

const addMissingSalesColumns = () => {
  const columns = getTableColumns('Sales');

  if (!columns.has('customer_name')) {
    db.executeSync('ALTER TABLE Sales ADD COLUMN customer_name TEXT');
    console.log('Database migration applied: Sales.customer_name');
  }
};

const migrateKilogramsToGrams = () => {
  const kilogramValues = "'kg', 'kilogram', 'kilograms'";

  db.executeSync(`
    UPDATE Items
    SET quantity = quantity * 1000, unit = '${Unit.Gram}'
    WHERE LOWER(TRIM(unit)) IN (${kilogramValues});
  `);

  db.executeSync(`
    UPDATE SaleItems
    SET quantity = quantity * 1000, unit = '${Unit.Gram}'
    WHERE LOWER(TRIM(unit)) IN (${kilogramValues});
  `);

  db.executeSync(`
    UPDATE Sales
    SET total_items = (
      SELECT COALESCE(SUM(quantity), 0)
      FROM SaleItems
      WHERE SaleItems.sale_id = Sales.id
    );
  `);
};

export const setupDatabase = async (): Promise<boolean> => {
  try {
    db.executeSync(`
      CREATE TABLE IF NOT EXISTS Items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        item_name TEXT NOT NULL,
        search_tags TEXT,
        quantity REAL DEFAULT 0,
        purchase_price REAL DEFAULT 0,
        selling_price REAL NOT NULL DEFAULT 0,
        unit TEXT NOT NULL DEFAULT 'Piece',
        date_added TEXT
      );
    `);

    addMissingItemColumns();

    db.executeSync(`
      CREATE TABLE IF NOT EXISTS Sales (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        invoice_number TEXT NOT NULL UNIQUE,
        customer_name TEXT,
        total_amount REAL NOT NULL DEFAULT 0,
        total_items REAL NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );
    `);

    addMissingSalesColumns();

    db.executeSync(`
      CREATE TABLE IF NOT EXISTS SaleItems (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sale_id INTEGER NOT NULL,
        item_id INTEGER,
        item_name TEXT NOT NULL,
        quantity REAL NOT NULL,
        unit TEXT NOT NULL DEFAULT 'Piece',
        unit_price REAL NOT NULL,
        line_total REAL NOT NULL,
        FOREIGN KEY (sale_id) REFERENCES Sales(id) ON DELETE CASCADE
      );
    `);

    db.executeSync(
      'CREATE INDEX IF NOT EXISTS idx_items_name ON Items(item_name);',
    );
    db.executeSync(
      'CREATE INDEX IF NOT EXISTS idx_sale_items_sale_id ON SaleItems(sale_id);',
    );

    migrateKilogramsToGrams();

    console.log('Database initialized and migrated successfully.');
    return true;
  } catch (error) {
    console.error('Database setup failed:', error);
    return false;
  }
};

// Keep this only for an explicit development reset. Never call it on app startup.
export const clearDatabase = async (): Promise<boolean> => {
  try {
    db.executeSync('DROP TABLE IF EXISTS SaleItems');
    db.executeSync('DROP TABLE IF EXISTS Sales');
    db.executeSync('DROP TABLE IF EXISTS Items');
    return await setupDatabase();
  } catch (error) {
    console.error('Database reset failed:', error);
    return false;
  }
};
