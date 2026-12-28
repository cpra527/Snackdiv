import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePurchasePricing,
  extractLastFourDigits,
  filterReceipts,
  formatCurrency,
  formatMaskedPayment,
  generateReceiptNumber,
  isEligibleForPurchaseReceipt,
} from './receiptLogic';
import type { ReceiptRecord } from '../types/library';
import { INITIAL_RECEIPTS } from '../data/librarySeed';

test('INITIAL_RECEIPTS starts strictly empty', () => {
  assert.equal(INITIAL_RECEIPTS.length, 0);
});

test('calculatePurchasePricing computes subtotal, discount, tax, fee, and total accurately', () => {
  const full = calculatePurchasePricing(49, 2, undefined, 0.08, 1.5);
  assert.equal(full.originalPrice, 98);
  assert.equal(full.discountAmount, 0);
  assert.equal(full.taxAmount, 7.84);
  assert.equal(full.feeAmount, 1.5);
  assert.equal(full.totalPaid, 107.34);

  const discounted = calculatePurchasePricing(100, 1, 'SNACKDIV20', 0.1, 0);
  assert.equal(discounted.originalPrice, 100);
  assert.equal(discounted.discountAmount, 20);
  assert.equal(discounted.taxAmount, 8);
  assert.equal(discounted.totalPaid, 88);
});

test('isEligibleForPurchaseReceipt rejects failed, cancelled, pending, and undefined statuses', () => {
  assert.equal(isEligibleForPurchaseReceipt('succeeded'), true);
  assert.equal(isEligibleForPurchaseReceipt('failed'), false);
  assert.equal(isEligibleForPurchaseReceipt('cancelled'), false);
  assert.equal(isEligibleForPurchaseReceipt('pending'), false);
  assert.equal(isEligibleForPurchaseReceipt(undefined), false);
});

test('formatMaskedPayment and extractLastFourDigits never leak full card numbers', () => {
  assert.equal(extractLastFourDigits('4111-1111-1111-4242'), '4242');
  assert.equal(formatMaskedPayment('Visa', '4111-1111-1111-4242'), 'Visa •••• 4242');
  assert.equal(formatMaskedPayment('Mastercard', '89'), 'Mastercard ••••');
  assert.equal(formatCurrency(107.34, 'USD'), '$107.34');
});

test('generateReceiptNumber formats deterministic download and purchase prefixes', () => {
  const dt = new Date('2026-12-27T12:00:00Z');
  assert.equal(generateReceiptNumber('download', 'ab12cd99', dt), 'SDV-DL-20261227-AB12CD');
  assert.equal(generateReceiptNumber('purchase', 'ff00aa', dt), 'SDV-TX-20261227-FF00AA');
});

test('filterReceipts filters by all, downloads, purchases, refunds, and search query', () => {
  const sample: ReceiptRecord[] = [
    {
      id: 'r1',
      receiptNumber: 'SDV-DL-20261227-000001',
      ownerId: 'u1',
      kind: 'download',
      status: 'completed',
      isPaymentReceipt: false,
      idempotencyKey: 'k1',
      transactionId: 'DL-001',
      issuedAt: '2026-12-27T10:00:00Z',
      resourceId: 'res-1',
      resourceName: 'Alert Banner',
      resourceCategory: 'components',
      resourceVersion: 'v1.0.0',
      resourceLicense: 'MIT',
      customerName: 'User One',
      customerEmail: 'u1@example.com',
      quantity: 1,
      currency: 'USD',
      originalPrice: 0,
      discountAmount: 0,
      taxAmount: 0,
      feeAmount: 0,
      totalPaid: 0,
      verifiedByServer: true,
    },
    {
      id: 'r2',
      receiptNumber: 'SDV-TX-20261227-000002',
      ownerId: 'u1',
      kind: 'purchase',
      status: 'refunded',
      isPaymentReceipt: true,
      idempotencyKey: 'k2',
      transactionId: 'TX-002',
      issuedAt: '2026-12-27T11:00:00Z',
      resourceId: 'res-2',
      resourceName: 'Enterprise Dashboard Kit',
      resourceCategory: 'templates',
      resourceVersion: 'v2.0.0',
      resourceLicense: 'INTEC Pro',
      customerName: 'User One',
      customerEmail: 'u1@example.com',
      quantity: 1,
      currency: 'USD',
      originalPrice: 49,
      discountAmount: 0,
      taxAmount: 3.92,
      feeAmount: 0,
      totalPaid: 52.92,
      paymentMethodBrand: 'Visa',
      paymentLast4: '4242',
      paymentStatus: 'succeeded',
      refundedAt: '2026-12-27T11:30:00Z',
      refundAmount: 52.92,
      refundReference: 'RF-002',
      verifiedByServer: true,
    },
  ];

  assert.equal(filterReceipts(sample, 'all', '').length, 2);
  assert.equal(filterReceipts(sample, 'downloads', '').length, 1);
  assert.equal(filterReceipts(sample, 'purchases', '').length, 1);
  assert.equal(filterReceipts(sample, 'refunds', '').length, 1);
  assert.equal(filterReceipts(sample, 'all', 'enterprise')[0].id, 'r2');
  assert.equal(filterReceipts(sample, 'all', 'SDV-DL')[0].id, 'r1');
});
