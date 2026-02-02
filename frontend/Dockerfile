FROM node:20-alpine as build

WORKDIR /app

# Fix permissions for node user
RUN chown -R node:node /app

COPY --chown=node:node package.json package-lock.json* ./

# Install dependencies
RUN npm install

COPY --chown=node:node . .

# Build the app
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
