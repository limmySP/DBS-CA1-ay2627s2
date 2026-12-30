const { query } = require("../config/database");

async function createComment(memberId, reviewId, commentText, parentCommentId) {
  const text = typeof commentText === "string" ? commentText : null;
  const { rows } = await query("SELECT public.create_comment($1, $2, $3, $4) AS id", [
    memberId, reviewId, text, parentCommentId,
  ]);
  return rows[0].id;
}

async function deleteComment(memberId, commentId) {
  const { rows } = await query("SELECT public.delete_comment($1, $2) AS id", [memberId, commentId]);
  return rows[0].id;
}

module.exports = { createComment, deleteComment };
