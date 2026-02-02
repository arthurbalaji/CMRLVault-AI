#!/bin/bash
# CMRLVault AI 2.0 - Nginx & SSL Configuration
# Domain: cmrlvault.proudlypresents.in

set -e

DOMAIN="cmrlvault.proudlypresents.in"
EMAIL="admin@cmrlvault.proudlypresents.in"  # Change this to your email

echo "=========================================="
echo "Configuring Nginx for $DOMAIN"
echo "=========================================="

# Create Nginx configuration
echo "📝 Creating Nginx configuration..."
sudo tee /etc/nginx/sites-available/cmrlvault > /dev/null <<EOF
# CMRLVault AI 2.0 - Nginx Configuration

# Rate limiting
limit_req_zone \$binary_remote_addr zone=api_limit:10m rate=10r/s;
limit_req_zone \$binary_remote_addr zone=upload_limit:10m rate=2r/s;

server {
    listen 80;
    listen [::]:80;
    server_name $DOMAIN;

    # Redirect HTTP to HTTPS
    location / {
        return 301 https://\$server_name\$request_uri;
    }
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name $DOMAIN;

    # SSL certificates (will be configured by certbot)
    ssl_certificate /etc/letsencrypt/live/$DOMAIN/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/$DOMAIN/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    # Frontend (React app)
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
    }

    # Backend API
    location /api/ {
        limit_req zone=api_limit burst=20 nodelay;
        
        proxy_pass http://localhost:8000/api/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 300s;
        proxy_connect_timeout 75s;
    }

    # File uploads - larger timeout and size
    location /api/documents/upload {
        limit_req zone=upload_limit burst=5 nodelay;
        
        client_max_body_size 50M;
        proxy_pass http://localhost:8000/api/documents/upload;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 600s;
        proxy_connect_timeout 300s;
    }

    # API docs
    location /docs {
        proxy_pass http://localhost:8000/docs;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
    }

    location /openapi.json {
        proxy_pass http://localhost:8000/openapi.json;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
    }

    # Gzip compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_proxied any;
    gzip_types text/plain text/css text/xml text/javascript application/javascript application/json application/xml;
}
EOF

# Enable the site
echo "🔗 Enabling site..."
sudo ln -sf /etc/nginx/sites-available/cmrlvault /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default

# Test nginx config (will fail until SSL is configured)
echo "🔐 Obtaining SSL certificate..."

# First, create a temporary config without SSL for certbot
sudo tee /etc/nginx/sites-available/cmrlvault-temp > /dev/null <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name $DOMAIN;
    
    location / {
        root /var/www/html;
    }
}
EOF

sudo ln -sf /etc/nginx/sites-available/cmrlvault-temp /etc/nginx/sites-enabled/cmrlvault
sudo nginx -t && sudo systemctl reload nginx

# Get SSL certificate
sudo certbot certonly --nginx -d $DOMAIN --non-interactive --agree-tos --email $EMAIL

# Now enable the full config
sudo ln -sf /etc/nginx/sites-available/cmrlvault /etc/nginx/sites-enabled/cmrlvault
sudo rm -f /etc/nginx/sites-available/cmrlvault-temp

# Test and reload
echo "🔄 Testing and reloading Nginx..."
sudo nginx -t && sudo systemctl reload nginx

# Setup auto-renewal
echo "⏰ Setting up SSL auto-renewal..."
sudo systemctl enable certbot.timer
sudo systemctl start certbot.timer

echo "=========================================="
echo "✅ Nginx & SSL configured!"
echo ""
echo "Your site will be available at:"
echo "https://$DOMAIN"
echo "=========================================="
