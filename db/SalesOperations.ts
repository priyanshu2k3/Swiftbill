import { open } from '@op-engineering/op-sqlite';

const db = open({ name: 'InventoryData.db' });

export interface CartItem {
  item_id: number;
  item_name: string;
  quantity: number;
  unit: string;
  unit_price: number;
  available_quantity: number;
}

export interface SaleSummary {
  id: number;
  invoice_number: string;
  customer_name: string;
  total_amount: number;
  total_items: number;
  created_at: string;
}

export interface SaleLine {
  id?: number;
  sale_id?: number;
  item_id: number;
  item_name: string;
  quantity: number;
  unit: string;
  unit_price: number;
  line_total: number;
}

export interface CheckoutResult extends SaleSummary {
  lines: SaleLine[];
}

const createInvoiceNumber = () => {
  const now = new Date();
  const timestamp = now
    .toISOString()
    .replace(/[-:TZ.]/g, '')
    .slice(0, 14);
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `INV-${timestamp}-${suffix}`;
};

const getFirstRow = (rows: unknown): Record<string, unknown> | undefined =>
  ((rows || []) as Record<string, unknown>[])[0];

export const checkoutSale = async (
  cart: CartItem[],
  customerName: string,
): Promise<CheckoutResult> => {
  if (cart.length === 0) {
    throw new Error('Your cart is empty.');
  }

  const savedCustomerName = customerName.trim();

  db.executeSync('BEGIN IMMEDIATE TRANSACTION');

  try {
    const lines: SaleLine[] = [];

    for (const cartItem of cart) {
      if (!Number.isFinite(cartItem.quantity) || cartItem.quantity <= 0) {
        throw new Error(`Enter a valid quantity for ${cartItem.item_name}.`);
      }

      const itemResult = db.executeSync(
        `SELECT id, item_name, quantity, selling_price, unit
         FROM Items
         WHERE id = ?
         LIMIT 1`,
        [cartItem.item_id],
      );
      const inventoryItem = getFirstRow(itemResult.rows);

      if (!inventoryItem) {
        throw new Error(`${cartItem.item_name} no longer exists in inventory.`);
      }

      const currentStock = Number(inventoryItem.quantity || 0);
      if (currentStock < cartItem.quantity) {
        throw new Error(
          `Only ${currentStock} ${String(inventoryItem.unit || 'Piece')} of ${String(
            inventoryItem.item_name,
          )} is available.`,
        );
      }

      const unitPrice = Number(cartItem.unit_price);
      if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        throw new Error(`Enter a valid selling price for ${cartItem.item_name}.`);
      }

      lines.push({
        item_id: Number(inventoryItem.id),
        item_name: String(inventoryItem.item_name),
        quantity: cartItem.quantity,
        unit: String(inventoryItem.unit || 'Piece'),
        unit_price: unitPrice,
        line_total: Number((cartItem.quantity * unitPrice).toFixed(2)),
      });
    }

    const totalAmount = Number(
      lines.reduce((sum, line) => sum + line.line_total, 0).toFixed(2),
    );
    const totalItems = Number(
      lines.reduce((sum, line) => sum + line.quantity, 0).toFixed(3),
    );
    const invoiceNumber = createInvoiceNumber();
    const createdAt = new Date().toISOString();

    db.executeSync(
      `INSERT INTO Sales (
        invoice_number, customer_name, total_amount, total_items, created_at
      ) VALUES (?, ?, ?, ?, ?)`,
      [invoiceNumber, savedCustomerName, totalAmount, totalItems, createdAt],
    );

    const idResult = db.executeSync('SELECT last_insert_rowid() AS id');
    const saleId = Number(getFirstRow(idResult.rows)?.id);

    if (!saleId) {
      throw new Error('The invoice could not be created.');
    }

    for (const line of lines) {
      const stockResult = db.executeSync(
        `UPDATE Items
         SET quantity = quantity - ?
         WHERE id = ? AND quantity >= ?`,
        [line.quantity, line.item_id, line.quantity],
      );

      if (!stockResult.rowsAffected) {
        throw new Error(`Stock changed for ${line.item_name}. Please retry.`);
      }

      db.executeSync(
        `INSERT INTO SaleItems (
          sale_id,
          item_id,
          item_name,
          quantity,
          unit,
          unit_price,
          line_total
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          saleId,
          line.item_id,
          line.item_name,
          line.quantity,
          line.unit,
          line.unit_price,
          line.line_total,
        ],
      );
    }

    // Keep the database small: retain the 200 newest completed sales only.
    db.executeSync(
      `DELETE FROM SaleItems
       WHERE sale_id IN (
         SELECT id FROM Sales
         ORDER BY id DESC
         LIMIT -1 OFFSET 200
       )`,
    );
    db.executeSync(
      `DELETE FROM Sales
       WHERE id IN (
         SELECT id FROM Sales
         ORDER BY id DESC
         LIMIT -1 OFFSET 200
       )`,
    );

    db.executeSync('COMMIT');

    return {
      id: saleId,
      invoice_number: invoiceNumber,
      customer_name: savedCustomerName,
      total_amount: totalAmount,
      total_items: totalItems,
      created_at: createdAt,
      lines,
    };
  } catch (error) {
    try {
      db.executeSync('ROLLBACK');
    } catch (rollbackError) {
      console.error('Rollback failed:', rollbackError);
    }
    throw error;
  }
};

export const getRecentSales = async (limit = 10): Promise<SaleSummary[]> => {
  const safeLimit = Math.max(1, Math.min(Math.floor(limit), 200));

  try {
    const result = db.executeSync(
      `SELECT id, invoice_number, customer_name, total_amount, total_items, created_at
       FROM Sales
       ORDER BY id DESC
       LIMIT ?`,
      [safeLimit],
    );

    return ((result.rows || []) as Record<string, unknown>[]).map(row => ({
      id: Number(row.id),
      invoice_number: String(row.invoice_number || ''),
      customer_name: String(row.customer_name || ''),
      total_amount: Number(row.total_amount || 0),
      total_items: Number(row.total_items || 0),
      created_at: String(row.created_at || ''),
    }));
  } catch (error) {
    console.error('Error fetching sales history:', error);
    return [];
  }
};

export const getSaleLines = async (saleId: number): Promise<SaleLine[]> => {
  try {
    const result = db.executeSync(
      `SELECT id, sale_id, item_id, item_name, quantity, unit, unit_price, line_total
       FROM SaleItems
       WHERE sale_id = ?
       ORDER BY id ASC`,
      [saleId],
    );

    return ((result.rows || []) as Record<string, unknown>[]).map(row => ({
      id: Number(row.id),
      sale_id: Number(row.sale_id),
      item_id: Number(row.item_id),
      item_name: String(row.item_name || ''),
      quantity: Number(row.quantity || 0),
      unit: String(row.unit || 'Piece'),
      unit_price: Number(row.unit_price || 0),
      line_total: Number(row.line_total || 0),
    }));
  } catch (error) {
    console.error(`Error fetching invoice #${saleId}:`, error);
    return [];
  }
};

export const getAllSalesForBackup = async (): Promise<
  Array<SaleSummary & { lines: SaleLine[] }>
> => {
  const sales = await getRecentSales(200);
  return await Promise.all(
    sales.map(async sale => ({ ...sale, lines: await getSaleLines(sale.id) })),
  );
};
