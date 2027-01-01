const { query } = require("../config/database");

const textParameter = (value) => (typeof value === "string" ? value : null);

const createReview = async (memberId, productId, rating, reviewText) => {
  const { rows } = await query("SELECT * FROM public.create_review($1, $2, $3, $4)", [
    memberId, productId, rating, textParameter(reviewText),
  ]);
  return rows[0];
};

const getReviews = async (memberId) => {
  const { rows } = await query("SELECT * FROM public.get_reviews($1)", [memberId]);
  return rows;
};

const getReviewableProducts = async (memberId) => {
  const { rows } = await query("SELECT * FROM public.get_reviewable_products($1)", [memberId]);
  return rows;
};

const updateReview = async (memberId, reviewId, rating, reviewText) => {
  const { rows } = await query("SELECT * FROM public.update_review($1, $2, $3, $4)", [
    memberId, reviewId, rating, textParameter(reviewText),
  ]);
  return rows[0];
};

const deleteReview = async (memberId, reviewId) => {
  const { rows } = await query("SELECT public.delete_review($1, $2) AS id", [memberId, reviewId]);
  return rows[0].id;
};

module.exports = { createReview, getReviews, getReviewableProducts, updateReview, deleteReview };
