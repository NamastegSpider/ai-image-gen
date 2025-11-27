import supabaseAdmin from "#config/supabaseAdmin.js";

/**
 * @desc    Get all published blog posts (public access)
 * @route   GET /api/v1/blogs
 * @access  Public
 */
export const getPublishedBlogs = async (req, res) => {
  try {
    const {
      category,
      limit = 20,
      offset = 0,
      search,
      sort = "published_at",
      order = "desc",
    } = req.query;

    let query = supabaseAdmin
      .from("blog_posts")
      .select("*")
      .eq("status", "PUBLISHED")
      .order(sort, { ascending: order === "asc" })
      .range(offset, offset + limit - 1);

    // Filter by category if provided
    if (category) {
      query = query.eq("category", category);
    }

    // Search in title, excerpt, and content if search term provided
    if (search) {
      query = query.or(
        `title.ilike.%${search}%,excerpt.ilike.%${search}%,content.ilike.%${search}%`
      );
    }

    const { data: blogs, error } = await query;

    if (error) {
      console.error("Error fetching published blogs:", error);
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
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        hasMore: blogs?.length === parseInt(limit),
      },
    });
  } catch (error) {
    console.error("Get published blogs error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while fetching blogs",
    });
  }
};

/**
 * @desc    Get a single blog post by slug (public access)
 * @route   GET /api/v1/blogs/:slug
 * @access  Public
 */
export const getBlogBySlug = async (req, res) => {
  try {
    const { slug } = req.params;

    if (!slug) {
      return res.status(400).json({
        success: false,
        message: "Blog slug is required",
      });
    }

    const { data: blog, error } = await supabaseAdmin
      .from("blog_posts")
      .select("*")
      .eq("slug", slug)
      .eq("status", "PUBLISHED")
      .single();

    if (error || !blog) {
      return res.status(404).json({
        success: false,
        message: "Blog post not found",
      });
    }

    // Increment view count
    await supabaseAdmin
      .from("blog_posts")
      .update({ view_count: blog.view_count + 1 })
      .eq("id", blog.id);

    return res.status(200).json({
      success: true,
      message: "Blog post fetched successfully",
      data: {
        ...blog,
        view_count: blog.view_count + 1,
      },
    });
  } catch (error) {
    console.error("Get blog by slug error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while fetching blog post",
    });
  }
};

/**
 * @desc    Get blog categories (public access)
 * @route   GET /api/v1/blogs/categories
 * @access  Public
 */
export const getBlogCategories = async (req, res) => {
  try {
    const { data: categories, error } = await supabaseAdmin
      .from("blog_posts")
      .select("category")
      .eq("status", "PUBLISHED")
      .not("category", "is", null);

    if (error) {
      console.error("Error fetching blog categories:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to fetch categories",
        error: error.message,
      });
    }

    // Get unique categories with counts
    const categoryCounts = {};
    categories.forEach((item) => {
      if (item.category) {
        categoryCounts[item.category] =
          (categoryCounts[item.category] || 0) + 1;
      }
    });

    const uniqueCategories = Object.keys(categoryCounts).map((category) => ({
      name: category,
      count: categoryCounts[category],
    }));

    return res.status(200).json({
      success: true,
      message: "Categories fetched successfully",
      data: uniqueCategories,
      count: uniqueCategories.length,
    });
  } catch (error) {
    console.error("Get blog categories error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while fetching categories",
    });
  }
};

/**
 * @desc    Get blog tags (public access)
 * @route   GET /api/v1/blogs/tags
 * @access  Public
 */
export const getBlogTags = async (req, res) => {
  try {
    const { data: blogs, error } = await supabaseAdmin
      .from("blog_posts")
      .select("tags")
      .eq("status", "PUBLISHED")
      .not("tags", "is", null);

    if (error) {
      console.error("Error fetching blog tags:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to fetch tags",
        error: error.message,
      });
    }

    // Flatten and count tags
    const tagCounts = {};
    blogs.forEach((blog) => {
      if (blog.tags && Array.isArray(blog.tags)) {
        blog.tags.forEach((tag) => {
          if (tag) {
            tagCounts[tag] = (tagCounts[tag] || 0) + 1;
          }
        });
      }
    });

    const uniqueTags = Object.keys(tagCounts).map((tag) => ({
      name: tag,
      count: tagCounts[tag],
    }));

    return res.status(200).json({
      success: true,
      message: "Tags fetched successfully",
      data: uniqueTags,
      count: uniqueTags.length,
    });
  } catch (error) {
    console.error("Get blog tags error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while fetching tags",
    });
  }
};

/**
 * @desc    Get related blog posts (public access)
 * @route   GET /api/v1/blogs/:slug/related
 * @access  Public
 */
export const getRelatedBlogs = async (req, res) => {
  try {
    const { slug } = req.params;
    const { limit = 3 } = req.query;

    if (!slug) {
      return res.status(400).json({
        success: false,
        message: "Blog slug is required",
      });
    }

    // First get the current blog to find related posts
    const { data: currentBlog, error: currentError } = await supabaseAdmin
      .from("blog_posts")
      .select("category, tags")
      .eq("slug", slug)
      .eq("status", "PUBLISHED")
      .single();

    if (currentError || !currentBlog) {
      return res.status(404).json({
        success: false,
        message: "Blog post not found",
      });
    }

    // Find related posts by category and tags
    let query = supabaseAdmin
      .from("blog_posts")
      .select("*")
      .eq("status", "PUBLISHED")
      .neq("slug", slug)
      .limit(parseInt(limit));

    // If current blog has a category, prioritize posts from same category
    if (currentBlog.category) {
      query = query.eq("category", currentBlog.category);
    }

    const { data: relatedBlogs, error } = await query;

    if (error) {
      console.error("Error fetching related blogs:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to fetch related blogs",
        error: error.message,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Related blogs fetched successfully",
      data: relatedBlogs,
      count: relatedBlogs?.length || 0,
    });
  } catch (error) {
    console.error("Get related blogs error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while fetching related blogs",
    });
  }
};
