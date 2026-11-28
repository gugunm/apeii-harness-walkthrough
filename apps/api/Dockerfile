# The API image (docs/decision/0019, 0020). Build from the repo root:
#   docker build -f apps/api/Dockerfile -t kinora-api .
# The API reads harness.config.ts, prompts/ and plugins/ from the repo root, so the image keeps
# the monorepo layout. glibc base, not Alpine: the embedding model's onnxruntime-node needs it.
FROM node:22-bookworm-slim

RUN npm install -g pnpm@12.6.0 \
  && mkdir -p /app /data/uploads \
  && chown node:node /app /data/uploads

USER node
WORKDIR /app

# Dependencies first, so a source change does not download them again.
COPY --chown=node:node pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch

COPY --chown=node:node . .
# The API, the packages it uses, and the root (plugins resolve @apeii/plugins-client from it).
RUN pnpm install --offline --frozen-lockfile --filter "api..." --filter apeii-harness

WORKDIR /app/apps/api

# Download the embedding model into the image (decision 0012), so the API needs no internet for it.
RUN node --import tsx -e "await (await import('./src/module/knowledge/embed.ts')).embed(['ok'], 'query')"

ENV NODE_ENV=production PORT=3000 UPLOAD_DIR=/data/uploads
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=5s --retries=6 \
  CMD node -e "fetch('http://127.0.0.1:3000/').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"
CMD ["node", "--import", "tsx", "src/index.ts"]
