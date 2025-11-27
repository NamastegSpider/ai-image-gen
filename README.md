# Remix Server - Robust Architecture

A production-ready Express.js server with proper architecture implementation, featuring AI image generation via Replicate and PayPal payment processing.

## 🏗️ Architecture Overview

This server follows a clean, scalable architecture pattern:

```
src/
├── app.js                 # Main application setup
├── server.js              # Server entry point
├── api/
│   └── v1/
│       ├── routes/        # API route definitions
│       ├── controllers/   # Business logic handlers
│       ├── services/      # External service integrations
│       └── validators/    # Request validation
├── config/                # Configuration files
├── middlewares/           # Custom middleware
└── utils/                 # Utility functions
```

## 🚀 Features

- **AI Image Generation**: Integration with Replicate AI models
- **Payment Processing**: PayPal/Braintree payment integration
- **Database**: Supabase integration for data persistence
- **Security**: Helmet, CORS, rate limiting, input validation
- **Logging**: Structured logging with Winston
- **Error Handling**: Comprehensive error handling and responses
- **Health Checks**: System health monitoring endpoints
- **File Upload**: S3 integration for file storage

## 📋 Prerequisites

- Node.js >= 18.0.0
- npm or yarn
- Environment variables configured

## 🛠️ Installation

1. **Clone and install dependencies:**

   ```bash
   cd remixServer
   npm install
   ```

2. **Set up environment variables:**
   Create a `.env` file in the root directory:

   ```env
   # Server Configuration
   NODE_ENV=development
   PORT=4000
   FRONTEND_URL=http://localhost:3000

   # Replicate AI
   REPLICATE_API_TOKEN=your_replicate_token
   REPLICATE_ORG=your_org_name

   # Supabase
   SUPABASE_URL=your_supabase_url
   SUPABASE_ANON_KEY=your_supabase_anon_key

   # PayPal/Braintree
   BRAINTREE_MERCHANT_ID=your_merchant_id
   BRAINTREE_PUBLIC_KEY=your_public_key
   BRAINTREE_PRIVATE_KEY=your_private_key
   PAYPAL_ENVIRONMENT=sandbox

   # AWS S3 (Optional)
   AWS_ACCESS_KEY_ID=your_aws_access_key
   AWS_SECRET_ACCESS_KEY=your_aws_secret_key
   AWS_REGION=ap-south-1
   AWS_S3_BUCKET=your_bucket_name
   ```

3. **Start the server:**

   ```bash
   # Development mode
   npm run dev

   # Production mode
   npm start
   ```

## 📚 API Documentation

### Health Endpoints

- `GET /api/v1/health` - Basic health check
- `GET /api/v1/health/detailed` - Detailed health information
- `GET /api/v1/health/ready` - Readiness probe
- `GET /api/v1/health/live` - Liveness probe

### Replicate AI Endpoints

- `POST /api/v1/replicate/run` - Generate images
- `POST /api/v1/replicate/debug` - Debug endpoint (no credits)
- `POST /api/v1/replicate/test-simple` - Test with simple model
- `GET /api/v1/replicate/health` - Replicate service health

### PayPal Endpoints

- `POST /api/v1/paypal/create-order` - Create payment order
- `POST /api/v1/paypal/capture-order` - Capture payment
- `GET /api/v1/paypal/health` - PayPal service health

## 🔧 Development

### Project Structure

```
src/
├── api/v1/
│   ├── routes/           # Route definitions
│   │   ├── health.routes.js
│   │   ├── replicate.routes.js
│   │   └── paypal.routes.js
│   ├── controllers/      # Request handlers
│   │   ├── health.controller.js
│   │   ├── replicate.controller.js
│   │   └── paypal.controller.js
│   ├── services/         # Business logic
│   │   ├── health.service.js
│   │   ├── replicate.service.js
│   │   └── paypal.service.js
│   └── validators/       # Input validation
│       ├── replicate.validator.js
│       └── paypal.validator.js
├── config/
│   └── database.js       # Database configuration
├── middlewares/
│   ├── asyncHandler.middleware.js
│   ├── error.middleware.js
│   ├── logger.middleware.js
│   └── notFound.middleware.js
└── utils/
    ├── apiError.js       # Custom error class
    ├── apiResponse.js    # Response utilities
    ├── logger.js         # Logging configuration
    └── s3Upload.js       # S3 upload utility
```

### Adding New Features

1. **Create a new route** in `src/api/v1/routes/`
2. **Add controller logic** in `src/api/v1/controllers/`
3. **Implement business logic** in `src/api/v1/services/`
4. **Add validation** in `src/api/v1/validators/`
5. **Register the route** in `src/app.js`

### Error Handling

The server uses a centralized error handling system:

- Custom `ApiError` class for consistent error responses
- Global error middleware for catching all errors
- Structured error logging with context
- Client-friendly error messages

### Logging

Structured logging with Winston:

- Console output in development
- File logging in production
- Different log levels (error, warn, info, debug)
- Request/response logging middleware

## 🚀 Deployment

### Environment Variables

Ensure all required environment variables are set in production:

```bash
# Required
NODE_ENV=production
REPLICATE_API_TOKEN=your_token
SUPABASE_URL=your_url
SUPABASE_ANON_KEY=your_key

# Optional
PORT=4000
FRONTEND_URL=https://yourdomain.com
```

### Production Considerations

- Use a process manager (PM2, Docker, etc.)
- Set up proper logging and monitoring
- Configure rate limiting for production traffic
- Set up health checks for load balancers
- Use HTTPS in production
- Monitor memory usage and performance

## 🔒 Security Features

- **Helmet**: Security headers
- **CORS**: Cross-origin resource sharing
- **Rate Limiting**: Request throttling
- **Input Validation**: Request parameter validation
- **Error Sanitization**: Safe error messages
- **Environment Variables**: Secure configuration

## 📊 Monitoring

### Health Checks

The server provides comprehensive health monitoring:

- **Liveness Probe**: `GET /api/v1/health/live`
- **Readiness Probe**: `GET /api/v1/health/ready`
- **System Health**: `GET /api/v1/health`
- **Detailed Health**: `GET /api/v1/health/detailed`

### Logging

- Request/response logging
- Error tracking with stack traces
- Performance metrics
- Service health monitoring

## 🤝 Contributing

1. Follow the existing code structure
2. Add proper error handling
3. Include input validation
4. Write comprehensive logging
5. Test all endpoints
6. Update documentation

## 📄 License

ISC License

## 🆘 Support

For issues and questions:

1. Check the logs for error details
2. Verify environment variables
3. Test individual service health endpoints
4. Review API documentation
