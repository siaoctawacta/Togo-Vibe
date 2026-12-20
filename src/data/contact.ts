/** "+228 90 00 11 22" -> "tel:+22890001122". */
export const telUrl = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

/** WhatsApp click-to-chat with a prefilled message (works with or without the app installed). */
export const whatsappUrl = (number: string, message: string) =>
  `https://wa.me/${number.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
