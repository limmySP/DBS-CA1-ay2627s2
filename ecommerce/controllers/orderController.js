const orderModel = require("../models/orderModel");

const isPositiveInteger = (value) => Number.isInteger(value) && value > 0 && value <= 2147483647;

async function placeOrder(req, res) {
  const items = req.body?.items;
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ success: false, message: "Add a product to your cart first." });
  }
  if (items.some((item) => !isPositiveInteger(item?.productId) || !isPositiveInteger(item?.quantity))) {
    return res.status(400).json({ success: false, message: "Select a valid product and whole-number quantity for each item." });
  }
  if (new Set(items.map((item) => item.productId)).size !== items.length) {
    return res.status(400).json({ success: false, message: "Use one cart line per product." });
  }

  try {
    const { order, conflict } = await orderModel.placeOrder(req.user.id, items);
    if (conflict) return res.status(409).json({ success: false, message: conflict });
    return res.status(201).json({ success: true, order });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: "Could not place the order. Please try again." });
  }
}

module.exports = { placeOrder };
