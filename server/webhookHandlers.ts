import Stripe from 'stripe';
import { storage } from './storage';

export class WebhookHandlers {
  static async handleStripeEvent(event: any): Promise<void> {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object;
        const customerEmail = session.customer_email || session.customer_details?.email;
        const customerId = session.customer as string;
        const amountTotal = session.amount_total;

        // Determine tier based on price ($8.99/week = 899 cents, $19.99/week = 1999 cents)
        const tier = amountTotal === 899 ? 'plus' : 'pro';

        console.log('[WEBHOOK] Checkout completed for:', customerEmail);
        console.log('[WEBHOOK] Amount:', amountTotal, 'Tier:', tier);

        if (customerEmail) {
          const user = await storage.getUserByEmail(customerEmail);
          if (user) {
            await storage.updateUserStripeInfo(user.id, { stripeCustomerId: customerId });
            await storage.updateUserSubscription(user.id, {
              subscriptionStatus: 'active',
              subscriptionPriceId: session.subscription as string || null,
              subscriptionCurrentPeriodEnd: null,
            });
            console.log('[WEBHOOK] User subscription activated:', customerEmail);
          } else {
            console.error('[WEBHOOK] User not found for email:', customerEmail);
          }
        }
        break;
      }

      case 'customer.subscription.created':
      case 'customer.subscription.updated': {
        const subscription = event.data.object;
        const customerId = subscription.customer as string;

        console.log('[WEBHOOK] Subscription updated:', subscription.id);

        const user = await storage.getUserByStripeCustomerId(customerId);
        if (user) {
          await storage.updateUserSubscription(user.id, {
            stripeSubscriptionId: subscription.id,
            subscriptionStatus: subscription.status,
            subscriptionPriceId: subscription.items.data[0]?.price?.id || null,
            subscriptionCurrentPeriodEnd: new Date(subscription.current_period_end * 1000),
          });
          console.log('[WEBHOOK] Subscription updated for user:', user.email);
        }
        break;
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object;
        const customerId = subscription.customer as string;

        console.log('[WEBHOOK] Subscription canceled:', customerId);

        const user = await storage.getUserByStripeCustomerId(customerId);
        if (user) {
          await storage.updateUserSubscription(user.id, {
            subscriptionStatus: 'canceled',
            stripeSubscriptionId: null,
            subscriptionPriceId: null,
            subscriptionCurrentPeriodEnd: null,
          });
          console.log('[WEBHOOK] Subscription canceled for user:', user.email);
        }
        break;
      }

      case 'invoice.payment_succeeded': {
        const invoice = event.data.object;
        if (invoice.subscription) {
          const customerId = invoice.customer as string;
          const user = await storage.getUserByStripeCustomerId(customerId);
          if (user) {
            await storage.updateUserSubscription(user.id, {
              subscriptionStatus: 'active',
            });
            console.log('[WEBHOOK] Payment succeeded for user:', user.email);
          }
        }
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object;
        if (invoice.subscription) {
          const customerId = invoice.customer as string;
          const user = await storage.getUserByStripeCustomerId(customerId);
          if (user) {
            await storage.updateUserSubscription(user.id, {
              subscriptionStatus: 'past_due',
            });
            console.log('[WEBHOOK] Payment failed for user:', user.email);
          }
        }
        break;
      }

      default:
        console.log('[WEBHOOK] Unhandled event type:', event.type);
    }
  }
}
