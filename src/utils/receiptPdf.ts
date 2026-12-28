import { jsPDF } from 'jspdf';
import type { ReceiptRecord } from '../types/library';
import {
  formatCurrency,
  formatMaskedPayment,
  formatReceiptTimestamp,
} from './receiptLogic';

/**
 * Generates and downloads a formatted thermal-style PDF receipt without opening popups.
 */
export function downloadReceiptPdf(receipt: ReceiptRecord): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: [280, 560],
  });

  // Warm thermal paper background
  doc.setFillColor(247, 243, 234);
  doc.rect(0, 0, 280, 560, 'F');

  let y = 32;
  const left = 22;
  const right = 258;

  const drawDivider = () => {
    doc.setDrawColor(168, 162, 152);
    doc.setLineDashPattern([3, 3], 0);
    doc.line(left, y, right, y);
    doc.setLineDashPattern([], 0);
    y += 16;
  };

  const drawRow = (label: string, value: string, bold = false) => {
    doc.setFont('courier', bold ? 'bold' : 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(80, 77, 72);
    doc.text(label, left, y);
    doc.setTextColor(26, 26, 30);
    const lines = doc.splitTextToSize(value, 132) as string[];
    doc.text(lines, right, y, { align: 'right' });
    y += Math.max(14, lines.length * 11 + 4);
  };

  // Header
  doc.setFont('courier', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(20, 20, 24);
  doc.text('SNACKDIV UI LIBRARY', 140, y, { align: 'center' });
  y += 14;

  doc.setFont('courier', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(92, 88, 82);
  doc.text('INTEC · Industrial Innovation & Technology', 140, y, { align: 'center' });
  y += 14;

  const banner = receipt.isPaymentReceipt
    ? receipt.status === 'refunded'
      ? 'PURCHASE RECEIPT — REFUNDED'
      : 'PAYMENT RECEIPT'
    : 'DOWNLOAD RECEIPT — NOT A PAYMENT RECEIPT';

  doc.setFont('courier', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(35, 35, 42);
  doc.text(banner, 140, y, { align: 'center' });
  y += 14;

  drawDivider();

  drawRow('RECEIPT NO', receipt.receiptNumber, true);
  drawRow('REFERENCE', receipt.transactionId);
  drawRow('DATE', formatReceiptTimestamp(receipt.issuedAt));
  drawRow('STATUS', receipt.status.toUpperCase());

  drawDivider();

  drawRow('RESOURCE', receipt.resourceName, true);
  drawRow('CATEGORY', receipt.resourceCategory);
  drawRow('VERSION', receipt.resourceVersion);
  drawRow('LICENSE', receipt.resourceLicense);

  if (receipt.customerName || receipt.customerEmail) {
    drawRow('CUSTOMER', receipt.customerName || receipt.customerEmail);
    if (receipt.customerName && receipt.customerEmail) {
      drawRow('EMAIL', receipt.customerEmail);
    }
  }

  drawDivider();

  if (receipt.isPaymentReceipt) {
    drawRow('QUANTITY', String(receipt.quantity));
    drawRow('SUBTOTAL', formatCurrency(receipt.originalPrice, receipt.currency));
    if (receipt.discountAmount > 0) {
      drawRow(
        receipt.discountCode ? `DISCOUNT (${receipt.discountCode})` : 'DISCOUNT',
        `-${formatCurrency(receipt.discountAmount, receipt.currency)}`
      );
    }
    drawRow('TAX', formatCurrency(receipt.taxAmount, receipt.currency));
    if (receipt.feeAmount > 0) {
      drawRow('FEES', formatCurrency(receipt.feeAmount, receipt.currency));
    }
    drawDivider();
    drawRow('TOTAL PAID', formatCurrency(receipt.totalPaid, receipt.currency), true);
    drawRow('CURRENCY', receipt.currency);
    drawRow('PAYMENT', formatMaskedPayment(receipt.paymentMethodBrand, receipt.paymentLast4));
    drawRow('PAY STATUS', (receipt.paymentStatus ?? 'succeeded').toUpperCase());

    if (receipt.status === 'refunded') {
      drawDivider();
      drawRow('REFUND REF', receipt.refundReference ?? 'N/A');
      drawRow(
        'REFUNDED',
        formatCurrency(receipt.refundAmount ?? receipt.totalPaid, receipt.currency),
        true
      );
      if (receipt.refundReason) {
        drawRow('REASON', receipt.refundReason);
      }
      if (receipt.refundedAt) {
        drawRow('REFUND DATE', formatReceiptTimestamp(receipt.refundedAt));
      }
    }
  } else {
    drawRow('AMOUNT DUE', formatCurrency(0, receipt.currency), true);
    drawRow('TYPE', 'Free Resource Download');
    drawRow('DOWNLOAD', 'CONFIRMED');
  }

  drawDivider();

  doc.setFont('courier', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(92, 88, 82);
  const footerText = receipt.isPaymentReceipt
    ? 'Retain this receipt for your transaction records.'
    : 'Thank you for using Snackdiv UI Library. No payment was charged.';
  const footerLines = doc.splitTextToSize(footerText, 224) as string[];
  doc.text(footerLines, 140, y, { align: 'center' });

  doc.save(`${receipt.receiptNumber}.pdf`);
}
