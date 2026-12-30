const commentModel = require("../models/commentModel");
const { sendDatabaseError } = require("./databaseError");

async function createComment(req, res) {
  const { reviewId, commentText, parentCommentId = null } = req.body || {};
  try {
    const id = await commentModel.createComment(req.user.id, reviewId, commentText, parentCommentId);
    res.status(201).json({ success: true, id });
  } catch (error) {
    sendDatabaseError(res, error, "Review and comment IDs must be whole numbers.");
  }
}

async function deleteComment(req, res) {
  try {
    const id = await commentModel.deleteComment(req.user.id, req.params.id);
    res.json({ success: true, id });
  } catch (error) {
    sendDatabaseError(res, error, "Comment ID must be a whole number.");
  }
}

module.exports = { createComment, deleteComment };
