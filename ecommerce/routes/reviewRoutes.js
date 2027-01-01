const express = require("express");
const reviewController = require("../controllers/reviewController");
const { verifyToken } = require("../middleware/auth");

const router = express.Router();

router.use(verifyToken);
router.post("/create", reviewController.createReview);
router.get("/retrieve/all", reviewController.getReviews);
router.get("/eligible-products", reviewController.getReviewableProducts);
router.put("/update/:id", reviewController.updateReview);
router.delete("/delete/:id", reviewController.deleteReview);

module.exports = router;
