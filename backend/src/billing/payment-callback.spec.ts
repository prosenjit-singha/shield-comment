import {
  callbackTranId,
  ipnCloseStatus,
  isClosedStatus,
  isRetryOutcome,
  NOT_FAILED_OUTCOMES,
  PAYMENT_OUTCOMES,
  paymentReturnUrl,
  successReturn,
  validationOutcome,
} from './payment-callback.js';

describe('payment callbacks (pure)', () => {
  const row = { tranId: 'SCabc12345', amountBdt: 1000 };
  const valid = {
    status: 'VALID' as const,
    tranId: 'SCabc12345',
    amount: 1000,
    currency: 'BDT',
    valId: 'V1',
    bankTranId: 'B1',
    cardType: 'BKASH-BKash',
    riskLevel: 0,
    token: null,
  };

  it('validationOutcome: all checks pass for VALID and VALIDATED', () => {
    expect(validationOutcome(valid, row)).toBeNull();
    expect(
      validationOutcome({ ...valid, status: 'VALIDATED' }, row),
    ).toBeNull();
  });

  it('validationOutcome: invalid, tran id, currency, amount (in that order)', () => {
    expect(
      validationOutcome({ status: 'INVALID_TRANSACTION', valId: 'V1' }, row),
    ).toBe('INVALID');
    expect(validationOutcome({ ...valid, tranId: 'SCother000' }, row)).toBe(
      'TRAN_ID_MISMATCH',
    );
    expect(validationOutcome({ ...valid, currency: 'USD' }, row)).toBe(
      'CURRENCY_MISMATCH',
    );
    expect(validationOutcome({ ...valid, amount: 999.99 }, row)).toBe(
      'AMOUNT_MISMATCH',
    );
    expect(validationOutcome({ ...valid, amount: 10 }, row)).toBe(
      'AMOUNT_MISMATCH',
    );
  });

  it('callbackTranId: 1–64 character strings only', () => {
    expect(callbackTranId({ tran_id: 'SCabc' })).toBe('SCabc');
    expect(callbackTranId({ tran_id: 'x'.repeat(64) })).toHaveLength(64);
    expect(callbackTranId({ tran_id: 'x'.repeat(65) })).toBeNull();
    expect(callbackTranId({ tran_id: '' })).toBeNull();
    expect(callbackTranId({ tran_id: ['a'] })).toBeNull();
    expect(callbackTranId({})).toBeNull();
  });

  it('successReturn + isRetryOutcome', () => {
    expect(successReturn(PAYMENT_OUTCOMES.paid)).toBe('success');
    expect(successReturn(PAYMENT_OUTCOMES.paidDuplicateClaim)).toBe('success');
    expect(successReturn(PAYMENT_OUTCOMES.alreadyPaid)).toBe('success');
    expect(successReturn(PAYMENT_OUTCOMES.amountMismatch)).toBe('failed');
    expect(successReturn(PAYMENT_OUTCOMES.badSignature)).toBe('failed');
    expect(successReturn(PAYMENT_OUTCOMES.validationError)).toBe('pending');
    expect(isRetryOutcome(PAYMENT_OUTCOMES.activationFailed)).toBe(true);
    expect(isRetryOutcome(PAYMENT_OUTCOMES.unknownTranId)).toBe(false);
  });

  it('ipnCloseStatus (M9-T14c): CANCELLED → CANCELLED; FAILED / EXPIRED / UNATTEMPTED → FAILED; else null', () => {
    expect(ipnCloseStatus({ status: 'CANCELLED' })).toBe('CANCELLED');
    expect(ipnCloseStatus({ status: 'FAILED' })).toBe('FAILED');
    expect(ipnCloseStatus({ status: 'EXPIRED' })).toBe('FAILED');
    expect(ipnCloseStatus({ status: 'UNATTEMPTED' })).toBe('FAILED');
    expect(ipnCloseStatus({ status: 'VALID' })).toBeNull();
    expect(ipnCloseStatus({ status: 'failed' })).toBeNull();
    expect(ipnCloseStatus({ status: ['FAILED'] })).toBeNull();
    expect(ipnCloseStatus({})).toBeNull();
  });

  it('isClosedStatus + NOT_FAILED_OUTCOMES: ALREADY_CLOSED is not a failure, NO_VAL_ID / NOT_PENDING are', () => {
    expect(isClosedStatus('FAILED')).toBe(true);
    expect(isClosedStatus('CANCELLED')).toBe(true);
    expect(isClosedStatus('PAID')).toBe(false);
    expect(isClosedStatus('PENDING')).toBe(false);
    expect(NOT_FAILED_OUTCOMES).toContain(PAYMENT_OUTCOMES.alreadyClosed);
    expect(NOT_FAILED_OUTCOMES).not.toContain(PAYMENT_OUTCOMES.noValId);
    expect(NOT_FAILED_OUTCOMES).not.toContain(PAYMENT_OUTCOMES.notPending);
    expect(isRetryOutcome(PAYMENT_OUTCOMES.alreadyClosed)).toBe(false);
  });

  it('paymentReturnUrl: /billing with payment + tranId, trailing slash trimmed', () => {
    expect(paymentReturnUrl('https://app.x.com/', 'success', 'SC1 2')).toBe(
      'https://app.x.com/billing?payment=success&tranId=SC1+2',
    );
    expect(paymentReturnUrl('https://app.x.com', 'failed', null)).toBe(
      'https://app.x.com/billing?payment=failed',
    );
  });
});
