FROM node:20-alpine as build

WORKDIR /app

COPY package.json package-lock.json* ./

# Install dependencies
RUN npm install

# Fix permissions on node_modules binaries
RUN chmod -R +x node_modules/.bin/

COPY . .

# Build the app
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
