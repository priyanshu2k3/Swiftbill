import { open } from '@op-engineering/op-sqlite';
const db = open({ name: 'InventoryData.db' });



  export enum Unit {
    Kg = 'Kg',
    Gram = 'Gram',
    Litre = 'Litre',
    Piece = 'Piece',
    Box = 'Box',
    Packet = 'Packet',
    Chain = 'Chain',
  }
  export interface Item {
  id: number;                 // INTEGER PRIMARY KEY
  item_name: string;          // TEXT NOT NULL
  search_tags: string | null; // TEXT (Nullable because it lacks NOT NULL)
  quantity: number;           // INTEGER DEFAULT 0
  purchase_price: number;     // REAL DEFAULT 0
  selling_price: number;      // REAL NOT NULL
  date_added: string | null;  // TEXT (Nullable)
  unit: Unit;                  // TEXT (Enum)
}


export const setupDatabase = async (): Promise<boolean> => {
    try {
        const createTableQuery = `
          CREATE TABLE IF NOT EXISTS Items (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          item_name TEXT NOT NULL,
          search_tags TEXT,
          quantity INTEGER DEFAULT 0,
          purchase_price REAL DEFAULT 0,
          selling_price REAL NOT NULL,
          date_added TEXT
        );
      `;
      // op-sqlite supports both sync and async execution.
      // executeAsync is highly recommended so it doesn't block the UI thread.
      await db.executeSync(createTableQuery);
      
      console.log('Table created or already exists.');
      return true;
    } catch (error) {
      console.error('Database setup failed:', error);
      return false;
    }
  };

