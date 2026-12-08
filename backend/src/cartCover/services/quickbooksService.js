const axios = require('axios');

class QuickBooksService {
  constructor() {
    this.lastCustomerId = null;
  }

  isConfigured() {
    return Boolean(
      process.env.QUICKBOOKS_CLIENT_ID &&
      process.env.QUICKBOOKS_CLIENT_SECRET &&
      process.env.QUICKBOOKS_REALM_ID &&
      process.env.QUICKBOOKS_REFRESH_TOKEN
    );
  }

  async refreshAccessToken() {
    const credentials = Buffer.from(
      `${process.env.QUICKBOOKS_CLIENT_ID}:${process.env.QUICKBOOKS_CLIENT_SECRET}`
    ).toString('base64');
    const response = await axios.post(
      'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer',
      new URLSearchParams({ grant_type: 'refresh_token', refresh_token: process.env.QUICKBOOKS_REFRESH_TOKEN }).toString(),
      { headers: { Authorization: `Basic ${credentials}`, 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 30000 }
    );
    if (response.data.refresh_token) process.env.QUICKBOOKS_REFRESH_TOKEN = response.data.refresh_token;
    return response.data.access_token;
  }

  async request(method, path, data) {
    if (!this.isConfigured()) return null;
    const accessToken = await this.refreshAccessToken();
    const production = process.env.QUICKBOOKS_ENVIRONMENT !== 'sandbox';
    const base = production
      ? 'https://quickbooks.api.intuit.com'
      : 'https://sandbox-quickbooks.api.intuit.com';
    return axios.request({
      method,
      url: `${base}/v3/company/${process.env.QUICKBOOKS_REALM_ID}/${path}`,
      data,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });
  }

  async findOrCreateCustomer(order) {
    if (order.quickbooksCustomerId) {
      this.lastCustomerId = order.quickbooksCustomerId;
      return order.quickbooksCustomerId;
    }
    const customer = order.customer || {};
    const website = String(order.website || 'cartcover').toLowerCase();
    const brandName = website === 'clubpro' ? 'ClubPro' : 'Cart Covers';
    const shipping = order.shippingAddress || {};
    const response = await this.request('POST', 'customer', {
      DisplayName: `${customer.name || `${brandName} Customer`} - ${order.orderNumber}`,
      CompanyName: brandName,
      GivenName: customer.name || '',
      PrimaryEmailAddr: customer.email ? { Address: customer.email } : undefined,
      PrimaryPhone: customer.phone ? { FreeFormNumber: customer.phone } : undefined,
      BillAddr: {
        Line1: shipping.line1 || '',
        Line2: shipping.line2 || '',
        City: shipping.city || '',
        CountrySubDivisionCode: shipping.state || '',
        PostalCode: shipping.zip || '',
        Country: shipping.country || 'US',
      },
      Taxable: false,
    });
    this.lastCustomerId = response?.data?.Customer?.Id || null;
    return this.lastCustomerId;
  }

  async createOrGetInvoice(order) {
    if (!this.isConfigured()) return null;
    if (order.quickbooksInvoiceId) return order.quickbooksInvoiceId;

    const customerId = await this.findOrCreateCustomer(order);
    if (!customerId) throw new Error('QuickBooks customer could not be created');

    const brandName = String(order.website || 'cartcover').toLowerCase() === 'clubpro' ? 'ClubPro' : 'Cart Covers';
    const lines = (order.items || []).map((item) => ({
      Amount: Number(item.price || 0) * Number(item.quantity || 1),
      Description: `${item.name}${item.color ? ` - ${item.color}` : ''}`,
      DetailType: 'SalesItemLineDetail',
      SalesItemLineDetail: {
        Qty: Number(item.quantity || 1),
        UnitPrice: Number(item.price || 0),
        ItemRef: { value: item.sku || item.fishbowlPartNumber || 'CART-COVER', name: item.name },
      },
    }));

    if (Number(order.shipping || 0) > 0) {
      lines.push({
        Amount: Number(order.shipping),
        Description: 'Shipping & Handling',
        DetailType: 'SalesItemLineDetail',
        SalesItemLineDetail: {
          Qty: 1,
          UnitPrice: Number(order.shipping),
          ItemRef: { value: process.env.QUICKBOOKS_SHIPPING_ITEM_ID || 'SHIPPING' },
        },
      });
    }

    const response = await this.request('POST', 'invoice', {
      CustomerRef: { value: customerId },
      PrivateNote: `${brandName} order ${order.orderNumber}`,
      CustomerMemo: { value: `${brandName} order` },
      Line: lines,
    });
    this.lastCustomerId = customerId;
    return response?.data?.Invoice?.Id || null;
  }
}

module.exports = new QuickBooksService();
