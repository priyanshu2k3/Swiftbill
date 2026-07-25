import RNFS from 'react-native-fs';
import { getAllItems } from '../../db/ItemOperations';

export const createItemCatalogue = async (): Promise<string> => {
  const items = await getAllItems();
  const catalogue = items.map(({ purchase_price: _purchasePrice, selling_price: _sellingPrice, ...item }) => item);
  // Store the export in the shared Android Downloads directory so it is
  // visible in the phone's Files app instead of app-private storage.
  const path = `${RNFS.DownloadDirectoryPath}/item-catalogue.json`;

  await RNFS.writeFile(path, JSON.stringify(catalogue, null, 2), 'utf8');
  return path;
};

export const createCompleteItemCatalogue = async (): Promise<string> => {
  const path = `${RNFS.DownloadDirectoryPath}/item-catalogue-complete.json`;
  await RNFS.writeFile(path, JSON.stringify(await getAllItems(), null, 2), 'utf8');
  return path;
};
