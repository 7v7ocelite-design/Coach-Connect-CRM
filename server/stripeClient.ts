import Stripe from 'stripe';

export function getStripeClient() {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error('STRIPE_SECRET_KEY environment variable is not set');
  }
  return new Stripe(secretKey);
}

export function getStripePublishableKey() {
  return process.env.STRIPE_PUBLISHABLE_KEY || '';
}

export function getStripePrices() {
  return {
    plus: process.env.STRIPE_PRICE_PLUS || '',
    pro: process.env.STRIPE_PRICE_PRO || '',
  };
}
