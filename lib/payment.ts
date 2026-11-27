import { escapeHtml } from "./telegram";

/**
 * Реквізити для оплати беруться зі змінних середовища (Vercel → Settings → Environment Variables),
 * щоб номер картки не зберігався в коді на GitHub.
 *   PAYMENT_CARD=4441 1111 2222 3333
 *   PAYMENT_CARD_HOLDER=Денис Л.        (необов'язково)
 *   PAYMENT_BANK=monobank               (необов'язково)
 */
export interface PaymentDetails {
  card: string | null;
  holder: string | null;
  bank: string | null;
}

export function getPaymentDetails(): PaymentDetails {
  return {
    card: process.env.PAYMENT_CARD?.trim() || null,
    holder: process.env.PAYMENT_CARD_HOLDER?.trim() || null,
    bank: process.env.PAYMENT_BANK?.trim() || null,
  };
}

/** HTML-блок із реквізитами для повідомлення в Telegram */
export function paymentBlockHtml(amount: number, purpose: string): string {
  const p = getPaymentDetails();
  const lines = [`💳 <b>До сплати: ${amount.toLocaleString("uk-UA").replace(/ /g, " ")} грн</b>`];
  if (p.card) {
    lines.push(`Картка: <code>${escapeHtml(p.card)}</code>`);
    if (p.holder) lines.push(`Отримувач: ${escapeHtml(p.holder)}`);
    if (p.bank) lines.push(`Банк: ${escapeHtml(p.bank)}`);
  } else {
    lines.push("Реквізити для оплати надішле менеджер.");
  }
  lines.push(`Призначення: ${escapeHtml(purpose)}`);
  return lines.join("\n");
}
