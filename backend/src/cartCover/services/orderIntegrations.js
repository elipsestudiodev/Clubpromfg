const db = require('../db');
const fishbowl = require('../../../services/fishbowlService');
const quickbooks = require('./quickbooksService');

async function syncCartCoverOrder(order) {
  order.website = order.website || 'cartcover';
  const productIds = [...new Set((order.items || []).map((item) => item.product).filter(Boolean))];
  const products = await db.products.byIds(productIds);
  const productById = new Map(products.map((product) => [String(product._id), product]));
  const mappedItems = (order.items || []).map((item) => ({
    ...item,
    ...(productById.get(String(item.product)) || {}),
  }));

  if (order.status === 'processing' || order.status === 'shipped' || order.status === 'delivered') {
    const salesOrderNumber = await fishbowl.syncCartCoverSalesOrder(order, mappedItems);
    if (salesOrderNumber && !order.fishbowlSalesOrderNumber) {
      await db.orders.update(order._id, { fishbowlSalesOrderNumber: salesOrderNumber });
    }
  }

  if (order.paymentStatus === 'paid') {
    const invoiceId = await quickbooks.createOrGetInvoice(order);
    if (invoiceId) {
      const patch = { quickbooksInvoiceId: invoiceId };
      if (quickbooks.lastCustomerId) patch.quickbooksCustomerId = quickbooks.lastCustomerId;
      await db.orders.update(order._id, patch);
    }
  }

  return { fishbowl: order.fishbowlSalesOrderNumber, quickbooks: order.quickbooksInvoiceId };
}

module.exports = { syncCartCoverOrder };
