import RNPrint from 'react-native-print';

import type { CheckoutResult } from '../../db/SalesOperations';
import { getAppConfiguration } from './AppConfiguration';

const escapeHtml = (value: string | number) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

const money = (value: number) => `&#8377;${value.toFixed(2)}`;

export const printInvoice = async (invoice: CheckoutResult) => {
  if (!RNPrint || typeof RNPrint.print !== 'function') {
    throw new Error(
      'The Android print module is not available. Rebuild the app after installing react-native-print.',
    );
  }

  const config = await getAppConfiguration();
  const width =
    config.paperSize === '58mm'
      ? '58mm'
      : config.paperSize === '80mm'
        ? '80mm'
        : config.paperSize === 'custom'
          ? `${Math.max(30, Number(config.customWidthMm) || 80)}mm`
          : '210mm';
  const margin = `${Math.max(0, Number(config.marginMm) || 0)}mm`;
  const fontSize = `${Math.max(8, Number(config.fontSize) || 11)}pt`;
  const date = new Date(invoice.created_at).toLocaleString();
  const rows = invoice.lines
    .map(
      line => `<tr><td>${escapeHtml(line.item_name)}<br/><small>${line.quantity} ${escapeHtml(line.unit)} x ${money(line.unit_price)}</small></td><td class="amount">${money(line.line_total)}</td></tr>`,
    )
    .join('');

  const details = [config.address, config.phone && `Phone: ${config.phone}`]
    .filter(Boolean)
    .map(detail => `<div>${escapeHtml(detail)}</div>`)
    .join('');

  const html = `<!doctype html><html><head><meta charset="utf-8"/><style>
    @page { size: ${width} auto; margin: ${margin}; }
    body { font-family: Arial, sans-serif; font-size: ${fontSize}; color: #111; margin: 0; }
    .center { text-align: center; } .title { font-size: 1.35em; font-weight: bold; }
    .muted, small { color: #555; font-size: .88em; } table { width: 100%; border-collapse: collapse; margin-top: 10px; }
    td { border-bottom: 1px dashed #999; padding: 6px 0; vertical-align: top; }.amount { text-align: right; white-space: nowrap; }
    .total { font-weight: bold; font-size: 1.15em; border-top: 1px solid #111; padding-top: 8px; margin-top: 8px; }
    .footer { margin-top: 14px; text-align: center; }
  </style></head><body>
    <div class="center"><div class="title">${escapeHtml(config.businessName)}</div>${details}</div>
    <hr/><div>Invoice: ${escapeHtml(invoice.invoice_number)}</div><div>Customer: ${escapeHtml(invoice.customer_name || 'Walk-in customer')}</div>
    <div class="muted">${escapeHtml(date)}</div>
    ${config.showTaxNumber && config.taxNumber ? `<div class="muted">Tax No: ${escapeHtml(config.taxNumber)}</div>` : ''}
    <table>${rows}</table><div class="total amount">Total: ${money(invoice.total_amount)}</div>
    ${config.invoiceFooter ? `<div class="footer">${escapeHtml(config.invoiceFooter)}</div>` : ''}
  </body></html>`;

  await RNPrint.print({ html, jobName: `Invoice ${invoice.invoice_number}` });
};
