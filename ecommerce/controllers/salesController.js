const { getSalesSummary } = require("../models/salesModel");
const { sendDatabaseError } = require("./databaseError");

async function salesOrderSummary(req, res) {
  try {
    const report = await getSalesSummary(req.query);
    res.json({ success: true, ...report });
  } catch (error) {
    sendDatabaseError(res, error, "Choose valid dates and sales filters.");
  }
}

module.exports = { salesOrderSummary };
