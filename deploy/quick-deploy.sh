#!/bin/bash
# CMRLVault AI 2.0 - Quick Deploy Script
# Run this AFTER uploading project files to /opt/cmrlvault

set -e
cd /opt/cmrlvault

DOMAIN="cmrlvault.proudlypresents.in"
EMAIL="your-email@example.com"  # CHANGE THIS!

echo "🚀 CMRLVault AI 2.0 - Quick Deploy"
echo "=================================="

# Create .env with secure random passwords
echo "📝 Creating secure .env file..."
DB_PASS=$(openssl rand -hex 16)
JWT_KEY=$(openssl rand -hex 32)

cat > .env <<EOF
# Database
DB_USER=cmrlvault
DB_PASSWORD=$DB_PASS
DB_NAME=cmrlvault

# Security
JWT_SECRET=$JWT_KEY

# n8n Agents
N8N_BASE_URL=https://cmrlvaultai.proudlypresents.in/webhook

# CORS
CORS_ORIGINS=https://cmrlvault.proudlypresents.in,http://localhost:3000
EOF

echo "✅ .env created"

# Nginx config
echo "📝 Configuring Nginx..."
sudo tee /etc/nginx/sites-available/cmrlvault > /dev/null <<'NGINX'
limit_req_zone $binary_remote_addr zone=api_limit:10m rate=10r/s;

server {
    listen 80;
    server_name cmrlvault.proudlypresents.in;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name cmrlvault.proudlypresents.in;

    ssl_certificate /etc/letsencrypt/live/cmrlvault.proudlypresents.in/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/cmrlvault.proudlypresents.in/privkey.pem;

    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /api/ {
        limit_req zone=api_limit burst=20 nodelay;
        proxy_pass http://localhost:8000/api/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 300s;
    }

    location /api/documents/upload {
        client_max_body_size 50M;
        proxy_pass http://localhost:8000/api/documents/upload;
        proxy_read_timeout 600s;
    }

    location /docs {
        proxy_pass http://localhost:8000/docs;
    }

    location /openapi.json {
        proxy_pass http://localhost:8000/openapi.json;
    }
}
NGINX

sudo ln -sf /etc/nginx/sites-available/cmrlvault /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default

# Get SSL cert (first time only)
if [ ! -f /etc/letsencrypt/live/$DOMAIN/fullchain.pem ]; then
    echo "🔐 Getting SSL certificate..."
    # Temp config for certbot
    sudo tee /etc/nginx/sites-available/temp > /dev/null <<EOF
server {
    listen 80;
    server_name $DOMAIN;
    root /var/www/html;
}
EOF
    sudo ln -sf /etc/nginx/sites-available/temp /etc/nginx/sites-enabled/cmrlvault
    sudo nginx -t && sudo systemctl reload nginx
    sudo certbot certonly --nginx -d $DOMAIN --non-interactive --agree-tos --email $EMAIL
    sudo ln -sf /etc/nginx/sites-available/cmrlvault /etc/nginx/sites-enabled/cmrlvault
    sudo rm /etc/nginx/sites-available/temp
fi

sudo nginx -t && sudo systemctl reload nginx
echo "✅ Nginx configured"

# Start Docker containers
echo "🐳 Starting Docker containers..."
docker compose down 2>/dev/null || true
docker compose up -d --build

echo ""
echo "⏳ Waiting for services (30s)..."
sleep 30

# Health check
echo "🔍 Checking services..."
docker compose ps

echo ""
echo "=========================================="
echo "✅ DEPLOYMENT COMPLETE!"
echo ""
echo "🌐 Website: https://$DOMAIN"
echo "📡 API Docs: https://$DOMAIN/docs"
echo ""
echo "📊 View logs: docker compose logs -f"
echo "=========================================="
