export const PLANS = {
  free:   { label: 'Free',   price: 0,     priceLabel: '₹0/mo',   downloadLimit: 1  },
  bronze: { label: 'Bronze', price: 19900, priceLabel: '₹199/mo', downloadLimit: 5  },
  silver: { label: 'Silver', price: 49900, priceLabel: '₹499/mo', downloadLimit: 15 },
  gold:   { label: 'Gold',   price: 99900, priceLabel: '₹999/mo', downloadLimit: Infinity },
};

export const getPlanLimit = (plan) => PLANS[plan]?.downloadLimit ?? 1;
