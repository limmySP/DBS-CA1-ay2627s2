const express = require("express");
const { salesOrderSummary } = require("../controllers/salesController");
const { verifyToken, verifyAdmin } = require("../middleware/auth");

const router = express.Router();
router.get("/dashboard/salesOrderSummary", verifyToken, verifyAdmin, salesOrderSummary);

module.exports = router;
