const reviewModel = require("../models/reviewModel");

const reviewErrorStatus = { RV400: 400, RV403: 403, RV404: 404, RV409: 409 };

const sendReviewError = (res, error) => {
  const status = reviewErrorStatus[error.code];
  if (status) {
    return res.status(status).json({ success: false, message: error.message });
  }
  if (error.code === "22P02" || error.code === "22003") {
    return res.status(400).json({ success: false, message: "IDs and ratings must be valid whole numbers." });
  }
  if (error.code === "22021") {
    return res.status(400).json({ success: false, message: "Review text contains an invalid character." });
  }
  console.error(error);
  return res.status(500).json({ success: false, message: "Server error." });
};

const createReview = async (req, res) => {
  const { productId, rating, reviewText } = req.body || {};
  try {
    const review = await reviewModel.createReview(req.user.id, productId, rating, reviewText);
    res.status(201).json({ success: true, review });
  } catch (error) {
    sendReviewError(res, error);
  }
};

const getReviews = async (req, res) => {
  try {
    const reviews = await reviewModel.getReviews(req.user.id);
    res.json({ success: true, reviews });
  } catch (error) {
    sendReviewError(res, error);
  }
};

const updateReview = async (req, res) => {
  const { rating, reviewText } = req.body || {};
  try {
    const review = await reviewModel.updateReview(req.user.id, req.params.id, rating, reviewText);
    res.json({ success: true, review });
  } catch (error) {
    sendReviewError(res, error);
  }
};

const deleteReview = async (req, res) => {
  try {
    const id = await reviewModel.deleteReview(req.user.id, req.params.id);
    res.json({ success: true, id });
  } catch (error) {
    sendReviewError(res, error);
  }
};

module.exports = { createReview, getReviews, updateReview, deleteReview };
