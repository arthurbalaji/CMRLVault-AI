FROM node:20-alpine as build

WORKDIR /app

COPY package.json package-lock.json* ./

# Install dependencies with proper permissions
RUN npm install --legacy-peer-deps

COPY . .

# Rebuild binaries and build the app
RUN npm rebuild && npx tsc && npx vite build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
