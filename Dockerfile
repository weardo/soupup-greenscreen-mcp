FROM node:20-alpine

WORKDIR /app
COPY package.json mcp-server.mjs /app/
COPY src /app/src
COPY public/greenscreen-manifest.json /app/public/greenscreen-manifest.json

ENV SOUPUP_GREENSCREEN_ORIGIN=https://greenscreen.soupup.ai

ENTRYPOINT ["node", "/app/mcp-server.mjs"]
