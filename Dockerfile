FROM node:18-alpine

# Set node environment to production
ENV NODE_ENV=production

WORKDIR /app

# Copy package config first to leverage Docker layer caching
COPY package*.json ./

# Install only production dependencies
RUN npm ci --only=production

# Copy application source code
COPY src/ ./src/
COPY keys/ ./keys/
COPY scripts/ ./scripts/

EXPOSE 3000

# Start both the gateway app and pipe to log shipper on run
CMD ["sh", "-c", "node src/app.js | node scripts/logShipper.js"]