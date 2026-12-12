FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY . .
RUN --mount=type=secret,id=ca if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; npm ci --no-audit --fetch-retries=1 && npm run build

FROM node:24-bookworm-slim
WORKDIR /app
RUN mkdir /data && chown node:node /data
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chmod=644 apps/server/src/server.mjs .
ENV HOST=0.0.0.0 DATA_DIR=/data PORT=3000
USER node
EXPOSE 3000
CMD ["node","server.mjs"]
