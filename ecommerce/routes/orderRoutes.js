const express = require("express");
const orderController = require("../controllers/orderController");
const { verifyToken } = require("../middleware/auth");

const router = express.Router();

router.post("/checkout", verifyToken, orderController.placeOrder);

module.exports = router;
