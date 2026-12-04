
const PostModel = require("../Models/PostModel");
const UserModel = require("../Models/UserModel");
const mongoose = require("mongoose");

// CHECK USER
const getUser = async (userid) => {

    if (!userid || !mongoose.Types.ObjectId.isValid(userid)) {
        return null;
    }

    return await UserModel.findById(userid);
};


// CREATE POST
exports.createPost = async (req, res) => {

    try {

        const { content, userid } = req.body;

        const user = await getUser(userid);

        if (!user) {
            return res.status(401).json({
                message: "User not found. Please login again."
            });
        }

        if (!["student", "faculty"].includes(user.role?.toLowerCase())) {
            return res.status(403).json({
                message: "Admin cannot create posts"
            });
        }

        if ((!content || !content.trim()) && !req.file) {
            return res.status(400).json({
                message: "Write something or upload an image"
            });
        }

        const post = await PostModel.create({

            content: content?.trim() || "",

            image: req.file
                ? `/posts/${req.file.filename}`
                : "",

            createdBy: user._id

        });

        const result = await PostModel.findById(post._id)
            .populate("createdBy", "name email role")
            .populate("likes", "name")
            .populate("comments.user", "name role");

        return res.status(201).json({
            message: "Post created successfully",
            post: result
        });

    } catch (error) {

        console.log("Create Post Error:", error);

        return res.status(500).json({
            message: error.message
        });

    }

};


// ALL POSTS
exports.allPosts = async (req, res) => {

    try {

        const posts = await PostModel.find()
            .populate("createdBy", "name email role")
            .populate("likes", "name")
            .populate("comments.user", "name role")
            .sort({ createdAt: -1 });

        return res.status(200).json(posts);

    } catch (error) {

        console.log("Fetch Posts Error:", error);

        return res.status(500).json({
            message: error.message
        });

    }

};


// SINGLE POST
exports.onePost = async (req, res) => {

    try {

        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                message: "Invalid post ID"
            });
        }

        const post = await PostModel.findById(req.params.id)
            .populate("createdBy", "name email role")
            .populate("likes", "name")
            .populate("comments.user", "name role");

        if (!post) {
            return res.status(404).json({
                message: "Post not found"
            });
        }

        return res.status(200).json(post);

    } catch (error) {

        console.log("Single Post Error:", error);

        return res.status(500).json({
            message: error.message
        });

    }

};


// EDIT POST
exports.editPost = async (req, res) => {

    try {

        const { content, userid } = req.body;

        const user = await getUser(userid);

        if (!user) {
            return res.status(401).json({
                message: "User not found. Please login again."
            });
        }

        const post = await PostModel.findById(req.params.id);

        if (!post) {
            return res.status(404).json({
                message: "Post not found"
            });
        }

        if (post.createdBy.toString() !== user._id.toString()) {
            return res.status(403).json({
                message: "You can only edit your own posts"
            });
        }

        if (!content?.trim() && !post.image) {
            return res.status(400).json({
                message: "Post must contain text or an image"
            });
        }

        post.content = content?.trim() || "";

        await post.save();

        const updatedPost = await PostModel.findById(post._id)
            .populate("createdBy", "name email role")
            .populate("likes", "name")
            .populate("comments.user", "name role");

        return res.status(200).json({
            message: "Post updated successfully",
            post: updatedPost
        });

    } catch (error) {

        console.log("Edit Post Error:", error);

        return res.status(500).json({
            message: error.message
        });

    }

};


// DELETE POST
exports.deletePost = async (req, res) => {

    try {

        const { userid } = req.body;

        const user = await getUser(userid);

        if (!user) {
            return res.status(401).json({
                message: "User not found. Please login again."
            });
        }

        const post = await PostModel.findById(req.params.id);

        if (!post) {
            return res.status(404).json({
                message: "Post not found"
            });
        }

        const isOwner =
            post.createdBy.toString() === user._id.toString();

        const isAdmin = user.role?.toLowerCase() === "admin";

        if (!isOwner && !isAdmin) {
            return res.status(403).json({
                message: "You are not allowed to delete this post"
            });
        }

        await PostModel.findByIdAndDelete(req.params.id);

        return res.status(200).json({
            message: "Post deleted successfully"
        });

    } catch (error) {

        console.log("Delete Post Error:", error);

        return res.status(500).json({
            message: error.message
        });

    }

};


// LIKE / UNLIKE POST
exports.likePost = async (req, res) => {

    try {

        const userid = req.body.userid || req.body.userId;

        const user = await getUser(userid);

        if (!user) {
            return res.status(401).json({
                message: "User not found. Please login again."
            });
        }

        const post = await PostModel.findById(req.params.id);

        if (!post) {
            return res.status(404).json({
                message: "Post not found"
            });
        }

        const alreadyLiked = post.likes.some(
            id => id.toString() === user._id.toString()
        );

        if (alreadyLiked) {
            post.likes.pull(user._id);
        } else {
            post.likes.addToSet(user._id);
        }

        await post.save();

        const updatedPost = await PostModel.findById(post._id)
            .populate("createdBy", "name email role")
            .populate("likes", "name")
            .populate("comments.user", "name role");

        return res.status(200).json({
            message: alreadyLiked ? "Post unliked" : "Post liked",
            post: updatedPost
        });

    } catch (error) {

        console.log("Like Post Error:", error);

        return res.status(500).json({
            message: error.message
        });

    }

};


// ADD COMMENT
exports.addComment = async (req, res) => {

    try {

        const userid = req.body.userid || req.body.userId;
        const { text } = req.body;

        const user = await getUser(userid);

        if (!user) {
            return res.status(401).json({
                message: "User not found. Please login again."
            });
        }

        if (!text || !text.trim()) {
            return res.status(400).json({
                message: "Comment cannot be empty"
            });
        }

        const post = await PostModel.findById(req.params.id);

        if (!post) {
            return res.status(404).json({
                message: "Post not found"
            });
        }

        post.comments.push({
            user: user._id,
            text: text.trim()
        });

        await post.save();

        const updatedPost = await PostModel.findById(post._id)
            .populate("createdBy", "name email role")
            .populate("likes", "name")
            .populate("comments.user", "name role");

        return res.status(201).json({
            message: "Comment added successfully",
            post: updatedPost
        });

    } catch (error) {

        console.log("Add Comment Error:", error);

        return res.status(500).json({
            message: error.message
        });

    }

};


// DELETE COMMENT
exports.deleteComment = async (req, res) => {

    try {

        const { userid } = req.body;

        const user = await getUser(userid);

        if (!user) {
            return res.status(401).json({
                message: "User not found. Please login again."
            });
        }

        const post = await PostModel.findById(req.params.id);

        if (!post) {
            return res.status(404).json({
                message: "Post not found"
            });
        }

        const comment = post.comments.id(req.params.commentId);

        if (!comment) {
            return res.status(404).json({
                message: "Comment not found"
            });
        }

        const isCommentOwner =
            comment.user.toString() === user._id.toString();

        const isAdmin = user.role?.toLowerCase() === "admin";

        if (!isCommentOwner && !isAdmin) {
            return res.status(403).json({
                message: "You cannot delete this comment"
            });
        }

        comment.deleteOne();

        await post.save();

        const updatedPost = await PostModel.findById(post._id)
            .populate("createdBy", "name email role")
            .populate("likes", "name")
            .populate("comments.user", "name role");

        return res.status(200).json({
            message: "Comment deleted successfully",
            post: updatedPost
        });

    } catch (error) {

        console.log("Delete Comment Error:", error);

        return res.status(500).json({
            message: error.message
        });

    }

};
