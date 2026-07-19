import React, { useEffect, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import {
  getRecentSales,
  getSaleLines,
  type CheckoutResult,
  type SaleLine,
  type SaleSummary,
} from '../../db/SalesOperations';
import { printInvoice } from '../services/InvoicePrinter';

const money = (value: number) => `₹${value.toFixed(2)}`;

const formatDate = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
};

type SalesHistoryProps = {
  onRepeatSale: (lines: SaleLine[]) => void;
};

function SalesHistory({ onRepeatSale }: SalesHistoryProps) {
  const [sales, setSales] = useState<SaleSummary[]>([]);
  const [receipt, setReceipt] = useState<CheckoutResult | null>(null);

  useEffect(() => {
    void getRecentSales().then(setSales);
  }, []);

  const openSale = async (sale: SaleSummary) => {
    const lines = await getSaleLines(sale.id);
    setReceipt({ ...sale, lines });
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Recent sales</Text>
        {sales.length === 0 ? (
          <Text style={styles.emptyText}>No completed sales yet.</Text>
        ) : (
          sales.map(sale => (
            <TouchableOpacity
              key={sale.id}
              style={styles.saleRow}
              onPress={() => {
                void openSale(sale);
              }}
            >
              <View>
                <Text style={styles.invoiceNumber}>{sale.invoice_number}</Text>
                <Text style={styles.date}>{sale.customer_name || 'Walk-in customer'}</Text>
                <Text style={styles.date}>{formatDate(sale.created_at)}</Text>
              </View>
              <Text style={styles.amount}>{money(sale.total_amount)}</Text>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      <Modal
        visible={Boolean(receipt)}
        transparent
        animationType="slide"
        onRequestClose={() => setReceipt(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.receiptCard}>
            <ScrollView contentContainerStyle={styles.receiptContent}>
              <Text style={styles.receiptTitle}>Swiftbill Invoice</Text>
              <Text style={styles.invoiceNumber}>{receipt?.invoice_number}</Text>
              <Text style={styles.date}>
                Customer: {receipt?.customer_name || 'Walk-in customer'}
              </Text>
              <Text style={styles.date}>
                {receipt ? formatDate(receipt.created_at) : ''}
              </Text>
              <View style={styles.divider} />
              {receipt?.lines.map((line, index) => (
                <View key={`${line.item_id}-${index}`} style={styles.lineRow}>
                  <View style={styles.lineMain}>
                    <Text style={styles.itemName}>{line.item_name}</Text>
                    <Text style={styles.date}>
                      {line.quantity} {line.unit} × {money(line.unit_price)}
                    </Text>
                  </View>
                  <Text style={styles.lineTotal}>{money(line.line_total)}</Text>
                </View>
              ))}
              <View style={styles.divider} />
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Total</Text>
                <Text style={styles.amount}>{money(receipt?.total_amount || 0)}</Text>
              </View>
              <TouchableOpacity style={styles.closeButton} onPress={() => setReceipt(null)}>
                <Text style={styles.closeButtonText}>Close invoice</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.printButton}
                onPress={() => {
                  if (receipt) {
                    void printInvoice(receipt).catch(error => console.error('Invoice print failed:', error));
                  }
                }}
              >
                <Text style={styles.closeButtonText}>Print invoice</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.repeatButton}
                onPress={() => {
                  if (!receipt) {
                    return;
                  }

                  onRepeatSale(receipt.lines);
                  setReceipt(null);
                }}
              >
                <Text style={styles.closeButtonText}>Repeat sale</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f7fb' },
  content: { padding: 16 },
  title: { fontSize: 22, fontWeight: '800', color: '#111827', marginBottom: 12 },
  emptyText: { textAlign: 'center', color: '#6b7280', padding: 24 },
  saleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', borderRadius: 10, padding: 14, marginBottom: 10 },
  invoiceNumber: { color: '#111827', fontWeight: '700' },
  date: { color: '#6b7280', fontSize: 12, marginTop: 3 },
  amount: { color: '#16a34a', fontWeight: '800', fontSize: 16 },
  modalOverlay: { flex: 1, justifyContent: 'center', padding: 20, backgroundColor: 'rgba(0,0,0,0.55)' },
  receiptCard: { maxHeight: '85%', borderRadius: 14, backgroundColor: '#fff' },
  receiptContent: { padding: 20 },
  receiptTitle: { color: '#111827', fontSize: 22, fontWeight: '800', marginBottom: 6 },
  divider: { height: 1, backgroundColor: '#d1d5db', marginVertical: 16 },
  lineRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9 },
  lineMain: { flex: 1 },
  itemName: { color: '#111827', fontWeight: '600' },
  lineTotal: { color: '#111827', fontWeight: '700' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalLabel: { color: '#111827', fontSize: 17, fontWeight: '700' },
  closeButton: { marginTop: 22, borderRadius: 8, paddingVertical: 13, alignItems: 'center', backgroundColor: '#007aff' },
  printButton: { marginTop: 10, borderRadius: 8, paddingVertical: 13, alignItems: 'center', backgroundColor: '#047857' },
  repeatButton: { marginTop: 10, borderRadius: 8, paddingVertical: 13, alignItems: 'center', backgroundColor: '#16a34a' },
  closeButtonText: { color: '#fff', fontWeight: '700' },
});

export default SalesHistory;
