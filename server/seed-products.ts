import Stripe from 'stripe';

function getStripeClient() {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error('STRIPE_SECRET_KEY not set');
  }
  return new Stripe(secretKey);
}

async function createProducts() {
  console.log('Creating Stripe products...');
  
  const stripe = getStripeClient();

  // Check if products already exist
  const existingProducts = await stripe.products.search({ 
    query: "name:'CFB Pipeline Pro'" 
  });
  
  if (existingProducts.data.length > 0) {
    console.log('Products already exist, skipping creation');
    console.log('Existing product:', existingProducts.data[0].id);
    
    // Get existing prices
    const prices = await stripe.prices.list({
      product: existingProducts.data[0].id,
      active: true
    });
    console.log('Existing prices:', prices.data.map(p => ({ id: p.id, amount: p.unit_amount })));
    return;
  }

  // Create the CFB Pipeline Pro subscription product
  const product = await stripe.products.create({
    name: 'CFB Pipeline Pro',
    description: 'Full access to CFB Pipeline recruiting tools. Get unlimited coach contacts, transfer portal intel, and roster opportunity tracking.',
    metadata: {
      tier: 'pro',
      features: 'coach_database,transfer_intel,roster_opportunities,priority_support'
    }
  });

  console.log('Created product:', product.id);

  // Create $8.99/week recurring price
  const weeklyPrice = await stripe.prices.create({
    product: product.id,
    unit_amount: 899, // $8.99 in cents
    currency: 'usd',
    recurring: { 
      interval: 'week',
      interval_count: 1
    },
    metadata: {
      display_name: 'Weekly Pro'
    }
  });

  console.log('Created weekly price:', weeklyPrice.id, '- $8.99/week');

  console.log('\n=== SETUP COMPLETE ===');
  console.log('Product ID:', product.id);
  console.log('Price ID (use this for checkout):', weeklyPrice.id);
  console.log('\nAdd this price ID to your frontend pricing page.');
}

createProducts()
  .then(() => {
    console.log('Done!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Error creating products:', error);
    process.exit(1);
  });
