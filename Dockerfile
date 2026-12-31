# Only for a server without Node.js of its own. RAST gives the port in $PORT.
FROM node:22-alpine
WORKDIR /app
COPY package.json server.mjs ./
COPY lib lib
COPY public public
COPY test test
COPY tools tools
USER node
ENV HOST=0.0.0.0
CMD ["node", "--max-old-space-size=192", "server.mjs"]
