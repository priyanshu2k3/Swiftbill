import { open } from '@op-engineering/op-sqlite';
import type { Item } from './TableDefination';
import { markItemsBackupDirty } from '../src/services/BackupState';

const db = open({ name: 'InventoryData.db' });

type AddItemPayload = Omit<Item, 'id' | 'date_added'>;
type UpdateItemPayload = Partial<Omit<Item, 'id' | 'date_added'>>;

type DatabaseValue = string | number | null;

const normalizeItem = (row: Record<string, unknown>): Item => ({
  id: Number(row.id),
  item_name: String(row.item_name || ''),
  search_tags:
    row.search_tags === null || row.search_tags === undefined
      ? null
      : String(row.search_tags),
  quantity: Number(row.quantity || 0),
  purchase_price: Number(row.purchase_price || 0),
  selling_price: Number(row.selling_price || 0),
  unit: String(row.unit || 'Piece'),
  date_added:
    row.date_added === null || row.date_added === undefined
      ? null
      : String(row.date_added),
});

export const addItem = async ({
  data,
}: {
  data: AddItemPayload;
}): Promise<boolean> => {
  const currentDate = new Date().toISOString();
  const insertQuery = `
    INSERT INTO Items (
      item_name,
      quantity,
      search_tags,
      purchase_price,
      selling_price,
      unit,
      date_added
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `;

  try {
    const result = db.executeSync(insertQuery, [
      data.item_name.trim(),
      data.quantity,
      data.search_tags?.trim() || data.item_name.trim(),
      data.purchase_price,
      data.selling_price,
      String(data.unit || 'Piece').trim() || 'Piece',
      currentDate,
    ]);

    const didAdd = Boolean(result.rowsAffected && result.rowsAffected > 0);
    if (didAdd) {
      void markItemsBackupDirty();
    }
    return didAdd;
  } catch (error) {
    console.error('Error adding item:', error);
    return false;
  }
};

export const createNewItem = async (
  itemName: string,
  quantity: number,
  sellingPrice: number,
  purchasePrice: number,
  unit: string,
  searchTags?: string,
): Promise<boolean> => {
  if (!itemName.trim() || quantity < 0 || sellingPrice < 0 || purchasePrice < 0) {
    return false;
  }

  return await addItem({
    data: {
      item_name: itemName.trim(),
      quantity,
      search_tags: searchTags?.trim() || itemName.trim(),
      purchase_price: purchasePrice,
      selling_price: sellingPrice,
      unit: unit.trim() || 'Piece',
    },
  });
};

export const viewItems = async (): Promise<Item[]> => {
  try {
    const result = db.executeSync(
      'SELECT * FROM Items ORDER BY item_name COLLATE NOCASE ASC',
    );
    return ((result.rows || []) as Record<string, unknown>[]).map(normalizeItem);
  } catch (error) {
    console.error('Error fetching items:', error);
    return [];
  }
};

export const getAllItems = viewItems;

export const getItemById = async (id: number): Promise<Item | null> => {
  try {
    const result = db.executeSync('SELECT * FROM Items WHERE id = ? LIMIT 1', [
      id,
    ]);
    const row = ((result.rows || []) as Record<string, unknown>[])[0];
    return row ? normalizeItem(row) : null;
  } catch (error) {
    console.error(`Error fetching item #${id}:`, error);
    return null;
  }
};

export const viewSearchItem = async (keyword: string): Promise<Item[]> => {
  const cleanedKeyword = keyword.trim();
  if (!cleanedKeyword) {
    return [];
  }

  const searchTerm = `%${cleanedKeyword}%`;
  const query = `
    SELECT *
    FROM Items
    WHERE item_name LIKE ? COLLATE NOCASE
       OR COALESCE(search_tags, '') LIKE ? COLLATE NOCASE
    ORDER BY item_name COLLATE NOCASE ASC
    LIMIT 30
  `;

  try {
    const result = db.executeSync(query, [searchTerm, searchTerm]);
    return ((result.rows || []) as Record<string, unknown>[]).map(normalizeItem);
  } catch (error) {
    console.error('Error searching items:', error);
    return [];
  }
};

const ALLOWED_UPDATE_FIELDS = new Set([
  'item_name',
  'search_tags',
  'quantity',
  'purchase_price',
  'selling_price',
  'unit',
]);

export const updateSearchItem = async (
  id: number,
  updates: UpdateItemPayload,
): Promise<boolean> => {
  const entries = Object.entries(updates).filter(
    ([key, value]) => ALLOWED_UPDATE_FIELDS.has(key) && value !== undefined,
  );

  if (entries.length === 0) {
    return false;
  }

  const setString = entries.map(([key]) => `${key} = ?`).join(', ');
  const values = entries.map(([, value]) => value as DatabaseValue);

  try {
    const result = db.executeSync(
      `UPDATE Items SET ${setString} WHERE id = ?`,
      [...values, id],
    );
    const didUpdate = Boolean(result.rowsAffected && result.rowsAffected > 0);
    if (didUpdate) {
      void markItemsBackupDirty();
    }
    return didUpdate;
  } catch (error) {
    console.error(`Error updating item #${id}:`, error);
    return false;
  }
};

export const deleteSearchItem = async (id: number): Promise<boolean> => {
  try {
    const result = db.executeSync('DELETE FROM Items WHERE id = ?', [id]);
    const didDelete = Boolean(result.rowsAffected && result.rowsAffected > 0);
    if (didDelete) {
      void markItemsBackupDirty();
    }
    return didDelete;
  } catch (error) {
    console.error(`Error deleting item #${id}:`, error);
    return false;
  }
};
