import { shopRequest, startMemberPage } from "/shop/session.js";

const endpoint = "/api/admin/dashboard/salesOrderSummary";
const filterNames = {
  startDate: "startDate",
  endDate: "endDate",
  productCategory: "productType",
  sortBy: "sortBy",
  genderFilter: "gender",
  statusFilter: "status",
};
const currency = new Intl.NumberFormat("en-SG", { style: "currency", currency: "SGD" });
const dates = new Intl.DateTimeFormat("en-SG", { dateStyle: "medium" });
const statusClasses = {
  COMPLETED: "status-completed",
  PACKING: "status-packing",
  CANCELLED: "status-cancelled",
};
const searchButton = document.getElementById("searchSummary");
const resetButton = document.getElementById("resetFilters");
const exportButton = document.getElementById("exportSummary");
const message = document.getElementById("message");
const resultCount = document.getElementById("resultCount");
const orderBody = document.getElementById("summaryTableBody");
const categoryBody = document.getElementById("categoryTableBody");
let shownRows = [];

function addRow(body, values) {
  const row = body.insertRow();
  for (const value of values) {
    row.insertCell().textContent = value ?? "";
  }
  return row;
}

function showEmpty(body, columns, text) {
  const cell = body.insertRow().insertCell();
  cell.colSpan = columns;
  cell.className = "table-placeholder";
  cell.textContent = text;
}

function orderValues(row) {
  return [
    "#" + row.orderId, dates.format(new Date(row.orderDatetime)),
    row.customerName, row.gender, row.productId === null ? "No items" : row.productName, row.productType,
    row.quantity, row.unitPrice === null ? "" : currency.format(row.unitPrice), currency.format(row.totalAmount), row.status,
  ];
}

function wrapCellText(cell, tagName, className = "") {
  const element = document.createElement(tagName);
  element.className = className;
  element.textContent = cell.textContent;
  cell.replaceChildren(element);
  return element;
}

function addOrderRow(order) {
  const { cells } = addRow(orderBody, orderValues(order));
  wrapCellText(cells[0], "strong");
  wrapCellText(cells[8], "strong");

  const categoryBadge = wrapCellText(cells[5], "span", "status-badge");
  categoryBadge.style.backgroundColor = "#e8f4fd";
  categoryBadge.style.color = "#1b6ca8";

  const statusBadge = wrapCellText(cells[9], "span", "status-badge");
  if (Object.hasOwn(statusClasses, order.status)) {
    statusBadge.classList.add(statusClasses[order.status]);
  }
}

function showReport({ rows, summary, categories }) {
  shownRows = rows;
  orderBody.replaceChildren();
  categoryBody.replaceChildren();
  for (const row of rows) addOrderRow(row);
  for (const row of categories) {
    addRow(categoryBody, [row.productType, row.orderCount, row.units, currency.format(row.revenue)]);
  }
  if (rows.length === 0) showEmpty(orderBody, 10, "No orders match these filters.");
  if (categories.length === 0) showEmpty(categoryBody, 4, "No sales in these categories.");

  resultCount.textContent = rows.length + (rows.length === 1 ? " row" : " rows");
  document.getElementById("statTotalOrders").textContent = summary.totalOrders;
  document.getElementById("statTotalCustomers").textContent = summary.totalCustomers;
  document.getElementById("statTotalRevenue").textContent = currency.format(summary.totalRevenue);
  document.getElementById("statAvgOrder").textContent = currency.format(summary.averageOrderValue);
}

async function loadSummary() {
  const params = new URLSearchParams();
  for (const [id, name] of Object.entries(filterNames)) {
    const value = document.getElementById(id).value;
    if (value) params.set(name, value);
  }

  searchButton.disabled = true;
  resetButton.disabled = true;
  exportButton.disabled = true;
  message.hidden = true;
  resultCount.textContent = "Loading...";
  try {
    const report = await shopRequest(endpoint + "?" + params);
    showReport(report);
  } catch (error) {
    message.textContent = error.message;
    message.hidden = false;
    resultCount.textContent = "Search failed";
  } finally {
    searchButton.disabled = false;
    resetButton.disabled = false;
    exportButton.disabled = shownRows.length === 0;
  }
}

function resetFilters() {
  for (const id of Object.keys(filterNames)) {
    document.getElementById(id).value = id === "sortBy" ? "order_date" : "";
  }
  loadSummary();
}

function csvCell(value) {
  let text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

function exportCsv() {
  const headings = Array.from(document.querySelectorAll("#summaryTable th"), (cell) => cell.textContent);
  const lines = [headings, ...shownRows.map(orderValues)];
  const csv = lines.map((line) => line.map(csvCell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "sales-order-summary.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

if (localStorage.getItem("role") !== "1") {
  window.location.replace("/auth/login");
} else if (startMemberPage()) {
  searchButton.addEventListener("click", loadSummary);
  resetButton.addEventListener("click", resetFilters);
  exportButton.addEventListener("click", exportCsv);
  loadSummary();
}
