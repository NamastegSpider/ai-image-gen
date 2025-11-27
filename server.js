// This file is deprecated. Please use the new architecture in src/server.js
//
// The new server is located at: src/server.js
//
// To start the server, run:
// npm run dev (for development)
// npm start (for production)
//
// For more information, see README.md

import { logger } from "./src/utils/logger.js";

logger.warn(
  "⚠️  This server.js file is deprecated. Please use src/server.js instead."
);

// Redirect to new server
import "./src/server.js";
