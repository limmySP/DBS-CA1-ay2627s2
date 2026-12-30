const errorStatuses = { RV400: 400, RV403: 403, RV404: 404, RV409: 409 };

function sendDatabaseError(res, error, invalidInput, invalidText = "Text contains an invalid character.") {
  const status = errorStatuses[error.code];
  if (status) return res.status(status).json({ success: false, message: error.message });
  if (["22P02", "22003", "22007", "22008"].includes(error.code)) {
    return res.status(400).json({ success: false, message: invalidInput });
  }
  if (error.code === "22021") {
    return res.status(400).json({ success: false, message: invalidText });
  }
  console.error(error);
  return res.status(500).json({ success: false, message: "Server error." });
}

module.exports = { sendDatabaseError };
