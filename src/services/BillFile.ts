import RNFS from 'react-native-fs';
import { getItemById } from '../../db/ItemOperations';
import type { Item } from '../../db/TableDefination';

const MAX_BILL_SIZE = 100 * 1024;
export type BillEntry = { item: Item; quantity: number };
export type BillFile = { entries: BillEntry[]; customerName: string };

export const readBillFile = async (path: string): Promise<BillFile> => {
  const filePath = path.replace(/^file:\/\//, '');
  const size = Number((await RNFS.stat(filePath)).size);
  if (size > MAX_BILL_SIZE) throw new Error('The .bill file must be 100 KB or smaller.');
  const text = await RNFS.readFile(filePath, 'utf8');
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new Error('The .bill file is not valid JSON.'); }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Invalid .bill structure.');
  const value = raw as Record<string, unknown>;
  const keys = Object.keys(value).sort().join(',');
  if (keys !== 'customer,items') throw new Error('The .bill file contains unknown or missing fields.');
  if (!value.customer || typeof value.customer !== 'object' || Array.isArray(value.customer) || !Array.isArray(value.items)) {
    throw new Error('Invalid .bill fields.');
  }
  const customer = value.customer as Record<string, unknown>;
  if (Object.keys(customer).sort().join(',') !== 'id,name,phone' ||
      typeof customer.id !== 'string' || typeof customer.name !== 'string' || typeof customer.phone !== 'string') {
    throw new Error('Invalid customer fields.');
  }
  const items = value.items as unknown[];
  if (!items.length || items.length > 500) throw new Error('The .bill file must contain 1 to 500 items.');
  const entries: BillEntry[] = [];
  for (const entry of items) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) throw new Error('Invalid item entry.');
    const itemValue = entry as Record<string, unknown>;
    if (Object.keys(itemValue).sort().join(',') !== 'id,quantity') throw new Error('Each item must contain only id and quantity.');
    if (typeof itemValue.id !== 'string' || !/^\d+$/.test(itemValue.id) || !Number.isFinite(itemValue.quantity) || Number(itemValue.quantity) <= 0) throw new Error('Invalid item id or quantity.');
    const item = await getItemById(Number(itemValue.id));
    if (!item) throw new Error(`Item ${itemValue.id} was not found in local inventory.`);
    entries.push({ item, quantity: Number(itemValue.quantity) });
  }
  return { entries, customerName: customer.name };
};
