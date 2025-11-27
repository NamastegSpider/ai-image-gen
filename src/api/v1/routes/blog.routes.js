import express from "express";
import {
  getPublishedBlogs,
  getBlogBySlug,
  getBlogCategories,
  getBlogTags,
  getRelatedBlogs,
} from "#controllers/blog.controller.js";

const router = express.Router();

/**
 * @route   GET /api/v1/blogs
 * @desc    Get all published blog posts (public access)
 * @access  Public
 */
router.get("/", getPublishedBlogs);

/**
 * @route   GET /api/v1/blogs/categories
 * @desc    Get all blog categories with post counts
 * @access  Public
 */
router.get("/categories", getBlogCategories);

/**
 * @route   GET /api/v1/blogs/tags
 * @desc    Get all blog tags with post counts
 * @access  Public
 */
router.get("/tags", getBlogTags);

/**
 * @route   GET /api/v1/blogs/:slug
 * @desc    Get a single blog post by slug
 * @access  Public
 */
router.get("/:slug", getBlogBySlug);

/**
 * @route   GET /api/v1/blogs/:slug/related
 * @desc    Get related blog posts for a specific blog
 * @access  Public
 */
router.get("/:slug/related", getRelatedBlogs);

export default router;
