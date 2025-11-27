import express from "express";
import { adminAuth } from "../../../middlewares/admin.middleware.js";
import {
  isAdmin,
  getUserSubscriptions,
  getPlans,
  createPlan,
  updatePlan,
  getUserUsage,
  getAllUsers,
  deleteUser,
  getAllBlogs,
  createBlog,
  updateBlog,
  deleteBlog,
  getLeads,
} from "#controllers/admin.controller.js";
import { unifiedHistoryController } from "#controllers/history.controller.js";
import { validateHistoryRequest } from "#validators/history.validator.js";
import { asyncHandler } from "../../../middlewares/asyncHandler.middleware.js";

const router = express.Router();

/**
 * @route   GET /api/v1/admin/is-admin
 * @desc    Check if user is admin
 * @access  Private/Admin
 */
router.get("/is-admin", adminAuth, isAdmin);

/**
 * @route   GET /api/v1/admin/user-subscriptions
 * @desc    Get all users with their subscription information
 * @access  Private/Admin
 */
router.get("/user-subscriptions", adminAuth, getUserSubscriptions);

/**
 * @route   GET /api/v1/admin/plans
 * @desc    Get all plans
 * @access  Private/Admin
 */
router.get("/plans", adminAuth, getPlans);

/**
 * @route   POST /api/v1/admin/plans
 * @desc    Create a new plan
 * @access  Private/Admin
 */
router.post("/plans", adminAuth, createPlan);

/**
 * @route   PUT /api/v1/admin/plans/:id
 * @desc    Update plan price, description, or features
 * @access  Private/Admin
 */
router.put("/plans/:id", adminAuth, updatePlan);

/**
 * @route   GET /api/v1/admin/user-usage
 * @desc    Get all users with their current usage and limits
 * @access  Private/Admin
 */
router.get("/user-usage", adminAuth, getUserUsage);

/**
 * @route   GET /api/v1/admin/users
 * @desc    Get all users from profiles table
 * @access  Private/Admin
 */
router.get("/users", adminAuth, getAllUsers);

/**
 * @route   DELETE /api/v1/admin/users/:userId
 * @desc    Delete a user from auth.users (cascades to profiles)
 * @access  Private/Admin
 */
router.delete("/users/:userId", adminAuth, deleteUser);

/**
 * @route   GET /api/v1/admin/user-history
 * @desc    Get user history by userId and type
 * @access  Private/Admin
 */
router.get(
  "/user-history",
  adminAuth,
  validateHistoryRequest,
  asyncHandler(unifiedHistoryController)
);

/**
 * @route   GET /api/v1/admin/blogs
 * @desc    Get all blog posts (admin view - includes drafts)
 * @access  Private/Admin
 */
router.get("/blogs", adminAuth, getAllBlogs);

/**
 * @route   POST /api/v1/admin/blogs
 * @desc    Create a new blog post
 * @access  Private/Admin
 */
router.post("/create-blog", adminAuth, createBlog);

/**
 * @route   PUT /api/v1/admin/blogs/:id
 * @desc    Update a blog post
 * @access  Private/Admin
 */
router.put("/blogs/:id", adminAuth, updateBlog);

/**
 * @route   DELETE /api/v1/admin/blogs/:id
 * @desc    Delete a blog post
 * @access  Private/Admin
 */
router.delete("/blogs/:id", adminAuth, deleteBlog);

/**
 * @route   GET /api/v1/admin/leads
 * @desc    Get all leads with pagination
 * @access  Private/Admin
 */
router.get("/leads", adminAuth, getLeads);

export default router;
