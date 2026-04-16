# ---- Stage 1: Build ----
FROM node:20-alpine AS build
RUN apk add --no-cache python3 make g++

WORKDIR /app

# Copy workspace config and lockfile (layer caching)
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY packages/server/package.json packages/server/
COPY packages/client/package.json packages/client/
COPY packages/mcp-server/package.json packages/mcp-server/

# Install all dependencies (including devDependencies for build)
RUN npm ci

# Copy all source
COPY tsconfig.base.json ./
COPY packages/shared/ packages/shared/
COPY packages/server/ packages/server/
COPY packages/client/ packages/client/
COPY packages/mcp-server/ packages/mcp-server/

# Build: shared → mcp-server → server → client
RUN npx tsc -b packages/shared
RUN npm run build -w packages/mcp-server
RUN npm run build -w packages/server
RUN npm run build -w packages/client

# ---- Stage 2: Production ----
FROM node:20-alpine
RUN apk add --no-cache python3 make g++

WORKDIR /app

# Install production dependencies only
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY packages/server/package.json packages/server/
COPY packages/mcp-server/package.json packages/mcp-server/
RUN npm ci --omit=dev

# Copy built artifacts
COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY --from=build /app/packages/shared/package.json packages/shared/
COPY --from=build /app/packages/mcp-server/dist packages/mcp-server/dist
COPY --from=build /app/packages/server/dist packages/server/dist
COPY --from=build /app/packages/client/dist packages/client/dist

# Copy migration SQL files (tsc doesn't emit non-TS files)
COPY packages/server/src/db/migrations packages/server/dist/db/migrations

EXPOSE 8080

CMD ["node", "packages/server/dist/index.js"]
