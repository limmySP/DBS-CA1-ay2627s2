const { transaction } = require("../config/database");

async function placeOrder(memberId, items) {
  const productIds = items.map((item) => item.productId);

  return transaction(async (client) => {
    // Lock the products in ID order while checking and updating stock.
    const { rows: products } = await client.query(
      `SELECT id, name, stock_quantity
       FROM public.product
       WHERE id = ANY($1::integer[])
       ORDER BY id
       FOR UPDATE`,
      [productIds],
    );
    const productsById = new Map(products.map((product) => [product.id, product]));
    for (const { productId, quantity } of items) {
      const product = productsById.get(productId);
      if (!product) return { conflict: "A product in your cart is no longer available." };
      if (Number(product.stock_quantity) < quantity) {
        return { conflict: `There isn’t enough stock for ${product.name || `product ${productId}`}.` };
      }
    }

    const { rows: [order] } = await client.query(
      `INSERT INTO public.sale_order (member_id, order_datetime, status)
       VALUES ($1, CURRENT_TIMESTAMP, 'PACKING')
       RETURNING id, status`,
      [memberId],
    );
    for (const { productId, quantity } of items) {
      await client.query(
        `INSERT INTO public.sale_order_item (sale_order_id, product_id, quantity)
         VALUES ($1, $2, $3)`,
        [order.id, productId, quantity],
      );
      await client.query(
        `UPDATE public.product
         SET stock_quantity = stock_quantity - $2
         WHERE id = $1`,
        [productId, quantity],
      );
    }
    const { rows: [{ total }] } = await client.query(
      `SELECT SUM(p.unit_price * i.quantity) AS total
       FROM public.sale_order_item AS i
       JOIN public.product AS p ON p.id = i.product_id
       WHERE i.sale_order_id = $1`,
      [order.id],
    );
    return { order: { ...order, total } };
  });
}

module.exports = { placeOrder };
