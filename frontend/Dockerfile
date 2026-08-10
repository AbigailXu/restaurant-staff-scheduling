# Development image. Its job is to make `docker compose up` enough to get the
# whole system running on a clean clone, with no Node install on the host.
FROM node:22-alpine

WORKDIR /app

# Dependencies install at build time so they are a cached layer; the source is
# bind-mounted at run time, so editing a component does not rebuild anything.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .

EXPOSE 5173

# --host binds 0.0.0.0; without it Vite listens only inside the container and
# the port mapping goes nowhere.
CMD ["npm", "run", "dev", "--", "--host"]
