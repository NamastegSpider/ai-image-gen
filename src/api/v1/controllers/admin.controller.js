import supabaseAdmin from "#config/supabaseAdmin.js";
import { ensureImage } from "#utils/s3Upload.js";

/**
 * @desc    Get all leads
 * @route   GET /api/v1/admin/leads
 * @access  Private/Admin
 */
export const getLeads = async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const pageNumber = parseInt(page, 10);
    const pageSize = Math.min(parseInt(limit, 10), 100);
    const startIndex = (pageNumber - 1) * pageSize;

    // Get total count for pagination
    const { count, error: countError } = await supabaseAdmin
      .from("leads")
      .select("*", { count: "exact", head: true });

    if (countError) throw countError;

    // Get paginated results
    const { data: leads, error } = await supabaseAdmin
      .from("leads")
      .select("*")
      .order("created_at", { ascending: false })
      .range(startIndex, startIndex + pageSize - 1);

    if (error) throw error;

    return res.status(200).json({
      success: true,
      data: leads,
      pagination: {
        total: count || 0,
        page: pageNumber,
        pageSize,
        totalPages: Math.ceil((count || 0) / pageSize),
      },
    });
  } catch (error) {
    console.error("Error fetching leads:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch leads",
      error: error.message,
    });
  }
};

/**
 * @desc    Check if user is admin
 * @route   GET /api/v1/admin/is-admin
 * @access  Private/Admin
 */
export const isAdmin = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      isAdmin: true,
      message: "Admin access granted",
      user: {
        id: req.admin.id,
        role: req.admin.role,
      },
    });
  } catch (error) {
    console.error("Admin check error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error during admin verification",
    });
  }
};

/**
 * @desc    Get all users with their subscription information
 * @route   GET /api/v1/admin/user-subscriptions
 * @access  Private/Admin
 */
export const getUserSubscriptions = async (req, res) => {
  try {
    // Fetch all profiles with their subscription and plan information
    const { data: profiles, error } = await supabaseAdmin
      .from("profiles")
      .select(
        `
        user_id,
        username,
        email,
        current_subscription_id,
        created_at,
        subscriptions!current_subscription_id (
          id,
          plan_id,
          status,
          started_at,
          expires_at,
          plans (
            id,
            name,
            plan_tier,
            price_cents,
            currency
          )
        )
      `
      )
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching user subscriptions:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to fetch user subscription data",
        error: error.message,
      });
    }

    // Transform the data to make it more frontend-friendly
    const transformedProfiles =
      profiles?.map((profile) => ({
        user_id: profile.user_id,
        username: profile.username,
        email: profile.email,
        current_subscription_id: profile.current_subscription_id,
        created_at: profile.created_at,
        subscription: profile.subscriptions
          ? {
              id: profile.subscriptions.id,
              plan_id: profile.subscriptions.plan_id,
              status: profile.subscriptions.status,
              started_at: profile.subscriptions.started_at,
              expires_at: profile.subscriptions.expires_at,
              plan: profile.subscriptions.plans
                ? {
                    id: profile.subscriptions.plans.id,
                    name: profile.subscriptions.plans.name,
                    plan_tier: profile.subscriptions.plans.plan_tier,
                    price_cents: profile.subscriptions.plans.price_cents,
                    currency: profile.subscriptions.plans.currency,
                  }
                : null,
            }
          : null,
      })) || [];

    return res.status(200).json({
      success: true,
      message: "User subscription data fetched successfully",
      data: transformedProfiles,
      count: transformedProfiles.length,
    });
  } catch (error) {
    console.error("Get user subscriptions error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while fetching user subscriptions",
    });
  }
};

/**
 * @desc    Get all plans
 * @route   GET /api/v1/admin/plans
 * @access  Private/Admin
 */
export const getPlans = async (req, res) => {
  try {
    const { data: plans, error } = await supabaseAdmin
      .from("plans")
      .select("*")
      .order("price_cents", { ascending: true });

    if (error) {
      console.error("Error fetching plans:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to fetch plans",
        error: error.message,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Plans fetched successfully",
      data: plans,
      count: plans?.length || 0,
    });
  } catch (error) {
    console.error("Get plans error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while fetching plans",
    });
  }
};

/**
 * @desc    Create a new plan
 * @route   POST /api/v1/admin/plans
 * @access  Private/Admin
 */
export const createPlan = async (req, res) => {
  try {
    const {
      name,
      description,
      price_cents,
      currency = "USD",
      duration = "1 mon",
      features = [],
      limits = {},
      plan_tier = "starter",
    } = req.body;

    // Validate required fields
    if (!name || !price_cents) {
      return res.status(400).json({
        success: false,
        message: "Name and price_cents are required",
      });
    }

    // Validate plan_tier
    const validTiers = ["free", "starter", "growth", "pro", "enterprise"];
    if (!validTiers.includes(plan_tier)) {
      return res.status(400).json({
        success: false,
        message: `Invalid plan_tier. Must be one of: ${validTiers.join(", ")}`,
      });
    }

    const { data: plan, error } = await supabaseAdmin
      .from("plans")
      .insert([
        {
          name,
          description,
          price_cents,
          currency,
          duration,
          features,
          limits,
          plan_tier,
        },
      ])
      .select("*")
      .single();

    if (error) {
      console.error("Error creating plan:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to create plan",
        error: error.message,
      });
    }

    return res.status(201).json({
      success: true,
      message: "Plan created successfully",
      data: plan,
    });
  } catch (error) {
    console.error("Create plan error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while creating plan",
    });
  }
};

/**
 * @desc    Update plan price, description, and features only
 * @route   PUT /api/v1/admin/plans/:id
 * @access  Private/Admin
 */
export const updatePlan = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id) {
      return res
        .status(400)
        .json({ success: false, message: "Plan ID is required" });
    }

    const { price_cents, description, features } = req.body;

    const updateData = {};
    if (price_cents !== undefined) {
      const parsed = parseInt(price_cents, 10);
      if (Number.isNaN(parsed) || parsed < 0) {
        return res.status(400).json({
          success: false,
          message: "price_cents must be a non-negative integer",
        });
      }
      updateData.price_cents = parsed;
    }
    if (description !== undefined) {
      updateData.description = description;
    }
    if (features !== undefined) {
      // Accept array or object; store as JSONB
      updateData.features = features;
    }

    if (Object.keys(updateData).length === 0) {
      return res
        .status(400)
        .json({ success: false, message: "No updatable fields provided" });
    }

    // Ensure plan exists first
    const { data: existing, error: fetchError } = await supabaseAdmin
      .from("plans")
      .select("id")
      .eq("id", id)
      .single();
    if (fetchError || !existing) {
      return res
        .status(404)
        .json({ success: false, message: "Plan not found" });
    }

    const { data: updated, error } = await supabaseAdmin
      .from("plans")
      .update(updateData)
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      console.error("Error updating plan:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to update plan",
        error: error.message,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Plan updated successfully",
      data: updated,
    });
  } catch (error) {
    console.error("Update plan error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Server error while updating plan" });
  }
};

/**
 * @desc    Get all users with their current usage and limits
 * @route   GET /api/v1/admin/user-usage
 * @access  Private/Admin
 */
export const getUserUsage = async (req, res) => {
  try {
    const { data: userUsage, error } = await supabaseAdmin
      .from("user_current_usage")
      .select("*")
      .order("user_id", { ascending: true });

    if (error) {
      console.error("Error fetching user usage:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to fetch user usage data",
        error: error.message,
      });
    }

    return res.status(200).json({
      success: true,
      message: "User usage data fetched successfully",
      data: userUsage,
      count: userUsage?.length || 0,
    });
  } catch (error) {
    console.error("Get user usage error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while fetching user usage",
    });
  }
};

/**
 * @desc    Get all users from profiles table
 * @route   GET /api/v1/admin/users
 * @access  Private/Admin
 */
export const getAllUsers = async (req, res) => {
  try {
    const { data: users, error } = await supabaseAdmin
      .from("profiles")
      .select(
        `
        user_id,
        username,
        email,
        avatar_url,
        created_at,
        updated_at,
        current_subscription_id,
        subscription_id
      `
      )
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching users:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to fetch users",
        error: error.message,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Users fetched successfully",
      data: users,
      count: users?.length || 0,
    });
  } catch (error) {
    console.error("Get users error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while fetching users",
    });
  }
};

/**
 * @desc    Delete a user from auth.users (cascades to profiles)
 * @route   DELETE /api/v1/admin/users/:userId
 * @access  Private/Admin
 */
export const deleteUser = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User ID is required",
      });
    }

    // Delete user from auth.users (this will cascade to profiles due to foreign key constraint)
    const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);

    if (error) {
      console.error("Error deleting user:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to delete user",
        error: error.message,
      });
    }

    return res.status(200).json({
      success: true,
      message: "User deleted successfully",
    });
  } catch (error) {
    console.error("Delete user error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while deleting user",
    });
  }
};

/**
 * @desc    Get all blog posts (admin view - includes drafts)
 * @route   GET /api/v1/admin/blogs
 * @access  Private/Admin
 */
export const getAllBlogs = async (req, res) => {
  try {
    const { status, category, limit = 50, offset = 0 } = req.query;

    let query = supabaseAdmin
      .from("blog_posts")
      .select("*")
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    // Filter by status if provided
    if (status) {
      query = query.eq("status", status);
    }

    // Filter by category if provided
    if (category) {
      query = query.eq("category", category);
    }

    const { data: blogs, error } = await query;

    if (error) {
      console.error("Error fetching blogs:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to fetch blogs",
        error: error.message,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Blogs fetched successfully",
      data: blogs,
      count: blogs?.length || 0,
    });
  } catch (error) {
    console.error("Get all blogs error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while fetching blogs",
    });
  }
};

/**
 * @desc    Create a new blog post
 * @route   POST /api/v1/admin/blogs
 * @access  Private/Admin
 */
export const createBlog = async (req, res) => {
  try {
    const {
      title,
      slug,
      excerpt,
      author_name,
      author_email,
      content,
      content_images = [],
      category,
      tags = [],
      status = "DRAFT",
      meta_description,
    } = req.body;

    // Validate required fields
    if (!title || !slug || !author_name) {
      return res.status(400).json({
        success: false,
        message: "Title, slug, and author_name are required",
      });
    }

    // Validate status
    const validStatuses = ["DRAFT", "PUBLISHED"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${validStatuses.join(", ")}`,
      });
    }

    // Process content images - upload to S3 if needed
    let processedImages = [];
    if (content_images && content_images.length > 0) {
      try {
        for (const image of content_images) {
          if (typeof image === "string" && image.trim()) {
            // Upload image to S3
            const result = await ensureImage(image, {
              prefix: "blog-images",
              category: "content",
              filename: `blog-${Date.now()}-${Math.random()
                .toString(36)
                .substr(2, 9)}.jpg`,
            });
            processedImages.push(result.url);
          }
        }
      } catch (imageError) {
        console.error("Error processing images:", imageError);
        return res.status(400).json({
          success: false,
          message: "Failed to process images",
          error: imageError.message,
        });
      }
    }

    // Handle content - can be string, object, or array (unstructured)
    let processedContent = content;
    if (typeof content === "object" && content !== null) {
      // If content is an object or array, stringify it
      processedContent = JSON.stringify(content);
    } else if (typeof content !== "string") {
      // Convert to string if it's not already
      processedContent = String(content || "");
    }

    // Set published_at if status is PUBLISHED
    const published_at =
      status === "PUBLISHED" ? new Date().toISOString() : null;

    const { data: blog, error } = await supabaseAdmin
      .from("blog_posts")
      .insert([
        {
          title,
          slug,
          excerpt,
          author_name,
          author_email,
          content: processedContent,
          content_images: processedImages,
          category,
          tags,
          status,
          published_at,
          meta_description,
        },
      ])
      .select("*")
      .single();

    if (error) {
      console.error("Error creating blog:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to create blog",
        error: error.message,
      });
    }

    return res.status(201).json({
      success: true,
      message: "Blog created successfully",
      data: blog,
    });
  } catch (error) {
    console.error("Create blog error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while creating blog",
    });
  }
};

/**
 * @desc    Update a blog post
 * @route   PUT /api/v1/admin/blogs/:id
 * @access  Private/Admin
 */
export const updateBlog = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      title,
      slug,
      excerpt,
      author_name,
      author_email,
      content,
      content_images,
      category,
      tags,
      status,
      meta_description,
    } = req.body;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Blog ID is required",
      });
    }

    // First check if blog exists
    const { data: existingBlog, error: fetchError } = await supabaseAdmin
      .from("blog_posts")
      .select("*")
      .eq("id", id)
      .single();

    if (fetchError || !existingBlog) {
      return res.status(404).json({
        success: false,
        message: "Blog not found",
      });
    }

    // Validate status if provided
    if (status) {
      const validStatuses = ["DRAFT", "PUBLISHED"];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: `Invalid status. Must be one of: ${validStatuses.join(
            ", "
          )}`,
        });
      }
    }

    // Build update object with only provided fields
    const updateData = {};

    // Handle basic fields
    if (title !== undefined) updateData.title = title;
    if (slug !== undefined) updateData.slug = slug;
    if (excerpt !== undefined) updateData.excerpt = excerpt;
    if (author_name !== undefined) updateData.author_name = author_name;
    if (author_email !== undefined) updateData.author_email = author_email;
    if (category !== undefined) updateData.category = category;
    if (tags !== undefined) updateData.tags = tags;
    if (meta_description !== undefined)
      updateData.meta_description = meta_description;

    // Handle content - can be string, object, or array (unstructured)
    if (content !== undefined) {
      if (typeof content === "object" && content !== null) {
        // If content is an object or array, stringify it
        updateData.content = JSON.stringify(content);
      } else if (typeof content !== "string") {
        // Convert to string if it's not already
        updateData.content = String(content || "");
      } else {
        updateData.content = content;
      }
    }

    // Handle content images - upload to S3 if needed
    if (content_images !== undefined) {
      let processedImages = [];

      if (content_images && content_images.length > 0) {
        try {
          for (const image of content_images) {
            if (typeof image === "string" && image.trim()) {
              // Check if it's already an S3 URL or needs upload
              if (
                (image.startsWith("http") && image.includes("s3")) ||
                image.startsWith("https://")
              ) {
                // Already an S3 URL, keep as is
                processedImages.push(image);
              } else {
                // Upload new image to S3
                const result = await ensureImage(image, {
                  prefix: "blog-images",
                  category: "content",
                  filename: `blog-${Date.now()}-${Math.random()
                    .toString(36)
                    .substr(2, 9)}.jpg`,
                });
                processedImages.push(result.url);
              }
            }
          }
        } catch (imageError) {
          console.error("Error processing images:", imageError);
          return res.status(400).json({
            success: false,
            message: "Failed to process images",
            error: imageError.message,
          });
        }
      }

      updateData.content_images = processedImages;
    }

    // Handle status change and published_at
    if (status !== undefined) {
      updateData.status = status;
      if (status === "PUBLISHED") {
        // Check if this is a status change from DRAFT to PUBLISHED
        if (existingBlog.status === "DRAFT" && !existingBlog.published_at) {
          updateData.published_at = new Date().toISOString();
        }
      }
    }

    // If no fields to update, return current blog
    if (Object.keys(updateData).length === 0) {
      return res.status(200).json({
        success: true,
        message: "No changes detected",
        data: existingBlog,
      });
    }

    const { data: blog, error } = await supabaseAdmin
      .from("blog_posts")
      .update(updateData)
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      console.error("Error updating blog:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to update blog",
        error: error.message,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Blog updated successfully",
      data: blog,
    });
  } catch (error) {
    console.error("Update blog error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while updating blog",
    });
  }
};

/**
 * @desc    Delete a blog post
 * @route   DELETE /api/v1/admin/blogs/:id
 * @access  Private/Admin
 */
export const deleteBlog = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Blog ID is required",
      });
    }

    // First check if blog exists
    const { data: existingBlog, error: fetchError } = await supabaseAdmin
      .from("blog_posts")
      .select("id, title")
      .eq("id", id)
      .single();

    if (fetchError || !existingBlog) {
      return res.status(404).json({
        success: false,
        message: "Blog not found",
      });
    }

    // Delete the blog
    const { error } = await supabaseAdmin
      .from("blog_posts")
      .delete()
      .eq("id", id);

    if (error) {
      console.error("Error deleting blog:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to delete blog",
        error: error.message,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Blog deleted successfully",
      data: {
        id: existingBlog.id,
        title: existingBlog.title,
      },
    });
  } catch (error) {
    console.error("Delete blog error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while deleting blog",
    });
  }
};
