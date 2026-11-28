# Build from the repo root: docker build -f apps/api/Dockerfile .
# The API reads harness.config.ts, prompts/ and plugins/ from the repo root, so the image keeps the monorepo layout.
FROM node:22-slim
RUN npm install -g pnpm@12.6.0
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile --filter api...
WORKDIR /app/apps/api
ENV NODE_ENV=production PORT=3000 UPLOAD_DIR=/data/uploads
EXPOSE 3000
CMD ["node", "--import", "tsx", "src/index.ts"]
