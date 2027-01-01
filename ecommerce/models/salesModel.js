const { query } = require("../config/database");

async function getSalesSummary({ startDate, endDate, productType, gender, status, sortBy }) {
  const { rows } = await query("SELECT public.get_sale_order_summary($1, $2, $3, $4, $5, $6) AS report", [
    startDate || null, endDate || null, productType || null, gender || null, status || null, sortBy || "order_date",
  ]);
  return rows[0].report;
}

module.exports = { getSalesSummary };
