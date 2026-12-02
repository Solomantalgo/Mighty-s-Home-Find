export const checkoutConfig = {
  momoReceivingNumber: "256760592364",
  momoReceivingName: "Stacey Nakanwagi",
  whatsappNumber: "256778896804",
  depositUGX: 100000,
  ussdCode: "*185*1*1#",
};

export function whatsappLink(message: string) {
  return `https://wa.me/${checkoutConfig.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

