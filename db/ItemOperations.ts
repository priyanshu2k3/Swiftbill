  import { open } from '@op-engineering/op-sqlite';
  const db = open({ name: 'InventoryData.db' });


import {Item} from './TableDefination';

type AddItemPayload = Omit<Item, 'id' | 'date_added'>;
export const addItem = async ({ data }: { data: AddItemPayload }) => {
    const currentDate = new Date().toISOString();
  const insertQuery = `INSERT INTO Items (item_name, quantity, search_tags, purchase_price, selling_price, unit, date_added) VALUES ( ?, ?, ?, ?, ?, ?, ?)`;

    try {
      await db.executeSync(insertQuery, [
        data.item_name,
        data.quantity,
      data.search_tags || '',
        data.purchase_price,
        data.selling_price,
      data.unit || 'Piece',
      currentDate
    ]);
    console.log(`${data.item_name} added to database.`);
    return true;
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
searchTags?: string
): Promise<boolean> => {
const payload: AddItemPayload = {
  item_name: itemName,
  quantity,
  search_tags: searchTags || itemName,
  purchase_price: purchasePrice,
  selling_price: sellingPrice,
  unit: unit as any,
};

return await addItem({ data: payload });
};

  // 4. View Existing All Items (Console Log) — now returns rows for UI use
   export const viewItems = async (): Promise<Item[]> => {
    try {
      const result = await db.executeSync('SELECT * FROM Items');
      // op-sqlite returns the results in the `rows` property
        const rows = result.rows || [];
        console.log(
          'Current Database Items:',
          JSON.stringify(rows, null, 2),
        );
        return rows as unknown as Item[];
      } catch (error) {
        console.error('Error fetching items:', error);
        return [];
      }
    };

    // New helper that explicitly returns all items (alias for viewItems)
    export const getAllItems = async (): Promise<Item[]> => {
      return await viewItems();
    };

  
export const viewSearchItem = async (keyword: string):Promise<Item[]> => {
  // 1. Wrap the keyword in wildcards so it matches anywhere in the string
  const searchTerm = `%${keyword}%`;
  
  // 2. Write the query to check BOTH columns
  const query = `
    SELECT * FROM Items 
    WHERE item_name LIKE ? OR search_tags LIKE ?
  `;

  try {
    // 3. Execute the query. 
    // We pass searchTerm twice because there are two '?' in our query above.
    const result = await db.executeSync(query, [searchTerm, searchTerm]);
    
    // 4. Extract the results
    const foundItems = result.rows || [];
    
    console.log(`Found ${foundItems.length} results for: "${keyword}"`);
    console.log(JSON.stringify(foundItems, null, 2));

    // Return the items so you can display them in your FlatList or UI
    return foundItems as unknown as Item[]; 

  } catch (error) {
    console.error('Error searching items:', error);
    return []; // Return an empty array if it fails so the UI doesn't crash
  }
};

type UpdateItemPayload = Partial<Omit<Item, 'id' | 'date_added'>>;
export const updateSearchItem = async (id: number, updates: UpdateItemPayload) => {
  // 1. Get all the keys the user is trying to update (e.g., ['item_name', 'selling_price'])
  const keys = Object.keys(updates);
  
  // Safety check: if they passed an empty object, do nothing.
  if (keys.length === 0) {
    console.log('No data provided to update.');
    return;
  }

  // 2. Build the SET string dynamically.
  // This turns ['item_name', 'selling_price'] into "item_name = ?, selling_price = ?"
  const setString = keys.map(key => `${key} = ?`).join(', ');

  // 3. Extract the exact values in the same order
  const values = Object.values(updates);

  // 4. Combine it into the final SQL query
  const query = `UPDATE Items SET ${setString} WHERE id = ?`;

  try {
    // 5. Execute it! We use [...values, id] because the 'id' goes to the very last '?'
    await db.executeSync(query, [...values, id]);
    
    console.log(`Successfully updated item #${id}`);
  } catch (error) {
    console.error(`Error updating item #${id}:`, error);
  }
};

export const deleteSearchItem = async (id: number) => {
  // 1. The simple DELETE query
  const query = `DELETE FROM Items WHERE id = ?`;

  try {
    // 2. Execute the query, passing the ID into the array
    const result = await db.executeSync(query, [id]);

    // 3. Verify it actually deleted something!
    // 'rowsAffected' tells you how many rows were changed by your query.
    if (result.rowsAffected && result.rowsAffected > 0) {
      console.log(`Successfully deleted item #${id}`);
    } else {
      console.log(`Item #${id} was not found. Nothing was deleted.`);
    }

  } catch (error) {
    console.error(`Error deleting item #${id}:`, error);
  }
};