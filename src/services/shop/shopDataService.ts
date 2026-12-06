import { supabase } from '../../lib/supabase';
import { findBestCrossScriptMatches } from '../../utils/fuzzyMatch';
import type { PaymentMethod, VoiceCommandResult } from '../llm/schema';

export interface Product {
  id: string;
  shop_id: string;
  name: string;
  aliases: string[];
  unit: string;
  price: number;
  stock: number;
  low_stock_threshold: number | null;
  category: string | null;
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  shop_id: string;
  name: string;
  aliases: string[];
  phone: string | null;
  balance: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface TransactionItemRecord {
  id: string;
  transaction_id: string;
  shop_id: string;
  product_id: string | null;
  product_name: string;
  quantity: number;
  unit: string;
  unit_price: number;
  line_total: number;
}

export interface TransactionRecord {
  id: string;
  shop_id: string;
  created_by: string;
  type: 'sale' | 'khata' | 'payment' | 'stock_in';
  customer_id: string | null;
  customer_name: string | null;
  total_amount: number;
  payment_method: PaymentMethod | null;
  transcript: string | null;
  detected_language: string | null;
  parsed_intent: VoiceCommandResult | null;
  ai_reply: string | null;
  created_at: string;
  transaction_items?: TransactionItemRecord[];
}

export interface ShopWorkspaceData {
  products: Product[];
  customers: Customer[];
  transactions: TransactionRecord[];
}

export async function fetchShopWorkspace(shopId: string): Promise<ShopWorkspaceData> {
  if (!supabase) {
    return { products: [], customers: [], transactions: [] };
  }

  const [prodRes, custRes, txRes] = await Promise.all([
    supabase.from('products').select('*').eq('shop_id', shopId).order('name'),
    supabase.from('customers').select('*').eq('shop_id', shopId).order('name'),
    supabase
      .from('transactions')
      .select('*, transaction_items(*)')
      .eq('shop_id', shopId)
      .order('created_at', { ascending: false })
      .limit(100),
  ]);

  if (prodRes.error) throw prodRes.error;
  if (custRes.error) throw custRes.error;

  let txData = txRes.data;
  if (txRes.error) {
    // Fallback without embedded relationship join if schema cache hasn't refreshed
    const plainTxRes = await supabase
      .from('transactions')
      .select('*')
      .eq('shop_id', shopId)
      .order('created_at', { ascending: false })
      .limit(100);
    if (plainTxRes.error) throw plainTxRes.error;
    txData = plainTxRes.data;
  }

  return {
    products: ((prodRes.data ?? []) as Product[]).map((p) => ({
      ...p,
      price: Number(p.price),
      stock: Number(p.stock),
      aliases: p.aliases ?? [],
    })),
    customers: ((custRes.data ?? []) as Customer[]).map((c) => ({
      ...c,
      balance: Number(c.balance),
      aliases: c.aliases ?? [],
    })),
    transactions: ((txData ?? []) as TransactionRecord[]).map((tx) => ({
      ...tx,
      total_amount: Number(tx.total_amount),
    })),
  };
}

export async function saveProduct(
  shopId: string,
  input: {
    id?: string;
    name: string;
    aliases: string[];
    unit: string;
    price: number;
    stock: number;
    low_stock_threshold: number | null;
    category: string | null;
  }
): Promise<Product> {
  if (!supabase) throw new Error('Supabase not configured');

  if (input.id) {
    const { data, error } = await supabase
      .from('products')
      .update({
        name: input.name.trim(),
        aliases: input.aliases,
        unit: input.unit,
        price: input.price,
        stock: input.stock,
        low_stock_threshold: input.low_stock_threshold,
        category: input.category,
      })
      .eq('id', input.id)
      .eq('shop_id', shopId)
      .select('*')
      .single();
    if (error) throw error;
    return data as Product;
  }

  const { data, error } = await supabase
    .from('products')
    .insert({
      shop_id: shopId,
      name: input.name.trim(),
      aliases: input.aliases,
      unit: input.unit,
      price: input.price,
      stock: input.stock,
      low_stock_threshold: input.low_stock_threshold,
      category: input.category,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as Product;
}

export async function deleteProductById(shopId: string, productId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase not configured');
  const { error } = await supabase
    .from('products')
    .delete()
    .eq('id', productId)
    .eq('shop_id', shopId);
  if (error) throw error;
}

export async function saveCustomer(
  shopId: string,
  input: {
    id?: string;
    name: string;
    aliases: string[];
    phone: string | null;
    balance: number;
    notes: string | null;
  }
): Promise<Customer> {
  if (!supabase) throw new Error('Supabase not configured');

  if (input.id) {
    const { data, error } = await supabase
      .from('customers')
      .update({
        name: input.name.trim(),
        aliases: input.aliases,
        phone: input.phone,
        balance: input.balance,
        notes: input.notes,
      })
      .eq('id', input.id)
      .eq('shop_id', shopId)
      .select('*')
      .single();
    if (error) throw error;
    return data as Customer;
  }

  const { data, error } = await supabase
    .from('customers')
    .insert({
      shop_id: shopId,
      name: input.name.trim(),
      aliases: input.aliases,
      phone: input.phone,
      balance: input.balance,
      notes: input.notes,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as Customer;
}

export async function deleteCustomerById(
  shopId: string,
  customerId: string
): Promise<void> {
  if (!supabase) throw new Error('Supabase not configured');
  const { error } = await supabase
    .from('customers')
    .delete()
    .eq('id', customerId)
    .eq('shop_id', shopId);
  if (error) throw error;
}

export async function recordCustomerPayment(params: {
  shopId: string;
  customer: Customer;
  amount: number;
  paymentMethod?: PaymentMethod;
  transcript?: string;
  detectedLanguage?: string;
  aiReply?: string;
}): Promise<void> {
  if (!supabase) throw new Error('Supabase not configured');
  const newBalance = Number(params.customer.balance) - params.amount;

  const { error: custErr } = await supabase
    .from('customers')
    .update({ balance: newBalance })
    .eq('id', params.customer.id)
    .eq('shop_id', params.shopId);
  if (custErr) throw custErr;

  const { error: txErr } = await supabase.from('transactions').insert({
    shop_id: params.shopId,
    type: 'payment',
    customer_id: params.customer.id,
    customer_name: params.customer.name,
    total_amount: params.amount,
    payment_method: params.paymentMethod ?? 'cash',
    transcript: params.transcript ?? null,
    detected_language: params.detectedLanguage ?? null,
    ai_reply: params.aiReply ?? null,
  });
  if (txErr) throw txErr;
}

/**
 * Applies a confirmed VoiceCommandResult to inventory, customer khata, and transaction history.
 */
export async function applyVoiceCommandToShop(params: {
  shopId: string;
  command: VoiceCommandResult;
  transcript: string;
  products: Product[];
  customers: Customer[];
}): Promise<void> {
  if (!supabase) throw new Error('Supabase not configured');
  const { shopId, command, transcript, products, customers } = params;

  // 1. Resolve or create customer if referenced
  let resolvedCustomer: Customer | null = null;
  if (command.customerName) {
    const custHit = findBestCrossScriptMatches(command.customerName, customers, {
      minScore: 0.72,
      limit: 1,
    })[0];
    if (custHit) {
      resolvedCustomer = custHit.item;
    } else if (
      command.intent === 'ADD_KHATA' ||
      command.intent === 'ADD_CUSTOMER' ||
      command.intent === 'RECORD_PAYMENT'
    ) {
      resolvedCustomer = await saveCustomer(shopId, {
        name: command.customerName,
        aliases: [],
        phone: null,
        balance: 0,
        notes: null,
      });
    }
  }

  if (command.intent === 'ADD_CUSTOMER') {
    return;
  }

  // 2. Resolve items against catalog via cross-script fuzzy matching
  const resolvedItems: Array<{
    product: Product | null;
    productName: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    lineTotal: number;
  }> = [];

  for (const item of command.items) {
    const prodHit = findBestCrossScriptMatches(item.productName, products, {
      minScore: 0.7,
      limit: 1,
    })[0];

    let matchedProduct = prodHit?.item ?? null;
    if (!matchedProduct && (command.intent === 'ADD_PRODUCT' || command.intent === 'ADD_STOCK')) {
      matchedProduct = await saveProduct(shopId, {
        name: item.productName,
        aliases: item.normalizedQuery !== item.productName ? [item.normalizedQuery] : [],
        unit: item.unit || 'pcs',
        price: item.unitPrice ?? 0,
        stock: 0,
        low_stock_threshold: null,
        category: null,
      });
    }

    const unitPrice = item.unitPrice ?? matchedProduct?.price ?? 0;
    resolvedItems.push({
      product: matchedProduct,
      productName: matchedProduct?.name ?? item.productName,
      quantity: item.quantity,
      unit: item.unit || matchedProduct?.unit || 'pcs',
      unitPrice,
      lineTotal: item.quantity * unitPrice,
    });
  }

  if (command.intent === 'ADD_PRODUCT') {
    return;
  }

  if (command.intent === 'UPDATE_PRICE' && resolvedItems[0]?.product) {
    const newPrice = Math.max(0, Number(command.amount ?? resolvedItems[0].unitPrice) || 0);
    const { error: priceErr } = await supabase
      .from('products')
      .update({ price: newPrice })
      .eq('id', resolvedItems[0].product.id)
      .eq('shop_id', shopId);
    if (priceErr) throw priceErr;
    return;
  }

  if (command.intent === 'RECORD_PAYMENT' && resolvedCustomer) {
    const paidAmount = Math.max(0, Number(command.amount) || 0);
    await recordCustomerPayment({
      shopId,
      customer: resolvedCustomer,
      amount: paidAmount,
      paymentMethod: command.paymentMethod ?? 'cash',
      transcript,
      detectedLanguage: command.detectedLanguage,
      aiReply: command.replyText,
    });
    return;
  }

  const txType: TransactionRecord['type'] =
    command.intent === 'ADD_KHATA'
      ? 'khata'
      : command.intent === 'ADD_STOCK'
        ? 'stock_in'
        : 'sale';

  const itemsTotal = resolvedItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const totalAmount = Math.max(0, Number(command.amount ?? itemsTotal) || 0);

  // Update inventory quantities
  for (const item of resolvedItems) {
    if (!item.product) continue;
    const delta = txType === 'stock_in' ? item.quantity : -item.quantity;
    const nextStock = Math.max(0, Number(item.product.stock) + delta);
    const { error: stockErr } = await supabase
      .from('products')
      .update({ stock: nextStock })
      .eq('id', item.product.id)
      .eq('shop_id', shopId);
    if (stockErr) throw stockErr;
  }

  // Update customer udhar balance if khata
  if (txType === 'khata' && resolvedCustomer) {
    const nextBalance = Number(resolvedCustomer.balance) + totalAmount;
    const { error: balErr } = await supabase
      .from('customers')
      .update({ balance: nextBalance })
      .eq('id', resolvedCustomer.id)
      .eq('shop_id', shopId);
    if (balErr) throw balErr;
  }

  const { data: txRow, error: txErr } = await supabase
    .from('transactions')
    .insert({
      shop_id: shopId,
      type: txType,
      customer_id: resolvedCustomer?.id ?? null,
      customer_name: resolvedCustomer?.name ?? command.customerName,
      total_amount: totalAmount,
      payment_method: command.paymentMethod ?? (txType === 'khata' ? 'credit' : 'cash'),
      transcript,
      detected_language: command.detectedLanguage,
      parsed_intent: command,
      ai_reply: command.replyText,
    })
    .select('id')
    .single();

  if (txErr) throw txErr;

  if (resolvedItems.length > 0 && txRow) {
    const { error: itemsErr } = await supabase.from('transaction_items').insert(
      resolvedItems.map((item) => ({
        transaction_id: (txRow as { id: string }).id,
        shop_id: shopId,
        product_id: item.product?.id ?? null,
        product_name: item.productName,
        quantity: Math.max(0, Number(item.quantity) || 0),
        unit: item.unit,
        unit_price: Math.max(0, Number(item.unitPrice) || 0),
        line_total: Math.max(0, Number(item.lineTotal) || 0),
      }))
    );
    if (itemsErr) throw itemsErr;
  }
}
