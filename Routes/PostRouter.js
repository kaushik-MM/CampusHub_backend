
const express = require("express");
const PostRouter = express.Router();

const PostController = require("../Controllers/PostControllers");
const uploadPost = require("../middleware/uploadPost");

// CREATE POST
PostRouter.post(
    "/createPost",
    uploadPost.single("image"),
    PostController.createPost
);

// FETCH POSTS
PostRouter.get("/allPosts", PostController.allPosts);

// SINGLE POST
PostRouter.get("/onePost/:id", PostController.onePost);

// LIKE / UNLIKE
PostRouter.put("/likePost/:id", PostController.likePost);

// ADD COMMENT
PostRouter.post("/addComment/:id", PostController.addComment);

// DELETE COMMENT
PostRouter.delete(
    "/deleteComment/:id/:commentId",
    PostController.deleteComment
);

// EDIT POST
PostRouter.put("/editPost/:id", PostController.editPost);

// DELETE POST
PostRouter.delete("/deletePost/:id", PostController.deletePost);

module.exports = PostRouter;
