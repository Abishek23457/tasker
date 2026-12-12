FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN --mount=type=secret,id=ca if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; npm ci --no-audit --fetch-retries=1
COPY public public
COPY *.jsx style.css index.html ./
RUN npm run build

FROM node:24-bookworm-slim
WORKDIR /app
RUN mkdir /data && chown node:node /data
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chmod=644 server.mjs .
ENV HOST=0.0.0.0 DATA_DIR=/data PORT=3000
USER node
EXPOSE 3000
CMD ["node","server.mjs"]
