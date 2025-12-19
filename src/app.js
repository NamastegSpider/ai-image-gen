import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import compression from "compression";
import rateLimit from "express-rate-limit";
import "dotenv/config";

// Import routes
import replicateRoutes from "./api/v1/routes/replicate.routes.js";
import paypalRoutes from "./api/v1/routes/paypal.routes.js";
// import healthRoutes from "./api/v1/routes/health.routes.js";
import authRoutes from "./api/v1/routes/auth.routes.js";
import ecomInsightsRoutes from "./api/v1/routes/ecomInsights.routes.js";
import imageVariationsRoutes from "./api/v1/routes/imageVariations.routes.js";
import historyRoutes from "./api/v1/routes/history.routes.js";
import adminRoutes from "./api/v1/routes/admin.routes.js";
import subscriptionRoutes from "./api/v1/routes/subscription.routes.js";
import userRoutes from "./api/v1/routes/user.routes.js";
import blogRoutes from "./api/v1/routes/blog.routes.js";

// Import middlewares
import { errorHandler } from "./middlewares/error.middleware.js";
import { notFoundHandler } from "./middlewares/notFound.middleware.js";
import { requestLogger } from "./middlewares/logger.middleware.js";

const app = express();

// Security middleware
app.use(helmet());

// CORS configuration
// app.use(
//   cors({
//     origin: [
//       "http://localhost:3000",
//       "http://localhost:8080",
//       process.env.FRONTEND_URL,
//     ].filter(Boolean),
//     credentials: true,
//     methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
//     allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
//   })
// );

app.use(
  cors({
    origin: true, // This allows all origins
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Requested-With",
      "Accept",
      "Origin",
    ],
    optionsSuccessStatus: 200,
  })
);

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: {
    error: "Too many requests from this IP, please try again later.",
    code: "RATE_LIMIT_EXCEEDED",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use(limiter);

// Body parsing middleware (skip GET/HEAD to avoid JSON.parse on malformed GET bodies)
app.use((req, res, next) => {
  if (req.method === "GET" || req.method === "HEAD") return next();
  return express.json({ limit: "10mb" })(req, res, () =>
    express.urlencoded({ extended: true, limit: "10mb" })(req, res, next)
  );
});

// Compression middleware
app.use(compression());

// Logging middleware
app.use(morgan("combined"));
app.use(requestLogger);

// Health check endpoint
app.get("/", (req, res) => {
  res.json({
    message: "Remix Server API",
    version: "1.0.0",
    status: "running",
    timestamp: new Date().toISOString(),
  });
});

// Debug endpoint - list all registered routes
app.get("/api/v1/debug/routes", (req, res) => {
  const routes = [];
  app._router.stack.forEach((middleware) => {
    if (middleware.route) {
      routes.push({
        path: middleware.route.path,
        methods: Object.keys(middleware.route.methods),
      });
    } else if (middleware.name === "router") {
      middleware.handle.stack.forEach((handler) => {
        if (handler.route) {
          routes.push({
            path: middleware.regexp.source,
            route: handler.route.path,
            methods: Object.keys(handler.route.methods),
          });
        }
      });
    }
  });
  res.json({ registeredRoutes: routes });
});

// API routes
// app.use("/api/v1/health", healthRoutes);
app.use("/api/v1/replicate", replicateRoutes);
app.use("/api/v1/paypal", paypalRoutes);
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/ecom", ecomInsightsRoutes);
app.use("/api/v1/image-variations", imageVariationsRoutes);
app.use("/api/v1/history", historyRoutes);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/subscription", subscriptionRoutes);
app.use("/api/v1/user", userRoutes);
app.use("/api/v1/blogs", blogRoutes);

// Error handling middleware (must be last)
app.use(notFoundHandler);
app.use(errorHandler);

console.log("process.env.CLIENT_URL", process.env.CLIENT_URL);

export default app;
