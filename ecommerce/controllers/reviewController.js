const reviewModel = require("../models/reviewModel");
const { sendDatabaseError } = require("./databaseError");

const sendReviewError = (res, error) => {
  return sendDatabaseError(res, error, "IDs and ratings must be valid whole numbers.", "Review text contains an invalid character.");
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

const getReviewableProducts = async (req, res) => {
  try {
    const products = await reviewModel.getReviewableProducts(req.user.id);
    res.json({ success: true, products });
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

module.exports = { createReview, getReviews, getReviewableProducts, updateReview, deleteReview };
