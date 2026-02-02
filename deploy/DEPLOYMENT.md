# CMRLVault AI 2.0 - AWS Lightsail Deployment Guide

## Server Details
- **Static IP**: 13.202.244.201
- **Domain**: cmrlvault.proudlypresents.in
- **OS**: Ubuntu 22.04 LTS

---

## Step 1: Connect to Your Lightsail Instance

```bash
# From your local machine (Windows PowerShell)
ssh -i "your-key.pem" ubuntu@13.202.244.201

# Or use the browser-based SSH in AWS Lightsail Console
```

---

## Step 2: Initial Server Setup

Run these commands on your Lightsail instance:

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Docker
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER

# Install Docker Compose plugin
sudo apt install -y docker-compose-plugin

# Install Nginx and Certbot
sudo apt install -y nginx certbot python3-certbot-nginx

# Configure firewall
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw --force enable

# Create project directory
sudo mkdir -p /opt/cmrlvault
sudo chown $USER:$USER /opt/cmrlvault

# IMPORTANT: Log out and log back in for docker group
exit
```

---

## Step 3: Clone Project from Git

```bash
# On Lightsail instance
cd /opt/cmrlvault

# Clone the repository
git clone https://github.com/YOUR_USERNAME/cmrlvault-ai.git .

# Make deploy scripts executable
chmod +x deploy/*.sh
```

> **Note:** Replace `YOUR_USERNAME/cmrlvault-ai` with your actual GitHub repository path.

---

## Step 4: Configure Nginx & SSL

```bash
# Create Nginx config
sudo nano /etc/nginx/sites-available/cmrlvault
```

Paste this configuration:

```nginx
# Rate limiting
limit_req_zone $binary_remote_addr zone=api_limit:10m rate=10r/s;

server {
    listen 80;
    server_name cmrlvault.proudlypresents.in;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name cmrlvault.proudlypresents.in;

    # SSL will be configured by certbot
    ssl_certificate /etc/letsencrypt/live/cmrlvault.proudlypresents.in/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/cmrlvault.proudlypresents.in/privkey.pem;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;

    # Frontend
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

    # Backend API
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

    # File uploads
    location /api/documents/upload {
        client_max_body_size 50M;
        proxy_pass http://localhost:8000/api/documents/upload;
        proxy_read_timeout 600s;
    }

    # API docs
    location /docs {
        proxy_pass http://localhost:8000/docs;
    }

    location /openapi.json {
        proxy_pass http://localhost:8000/openapi.json;
    }
}
```

Now enable and get SSL:

```bash
# Enable site
sudo ln -s /etc/nginx/sites-available/cmrlvault /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default

# Get SSL certificate (run WITHOUT the full config first)
# Temporarily use simple config for certbot
sudo tee /etc/nginx/sites-available/cmrlvault-temp <<EOF
server {
    listen 80;
    server_name cmrlvault.proudlypresents.in;
    root /var/www/html;
}
EOF
sudo ln -sf /etc/nginx/sites-available/cmrlvault-temp /etc/nginx/sites-enabled/cmrlvault
sudo nginx -t && sudo systemctl reload nginx

# Get certificate
sudo certbot certonly --nginx -d cmrlvault.proudlypresents.in

# Now enable full config
sudo ln -sf /etc/nginx/sites-available/cmrlvault /etc/nginx/sites-enabled/cmrlvault
sudo nginx -t && sudo systemctl reload nginx
```

---

## Step 5: Create Environment File

```bash
cd /opt/cmrlvault

# Generate secure passwords
cat > .env <<EOF
POSTGRES_USER=cmrlvault
POSTGRES_PASSWORD=$(openssl rand -hex 16)
POSTGRES_DB=cmrlvault
JWT_SECRET=$(openssl rand -hex 32)
N8N_BASE_URL=https://cmrlvaultai.proudlypresents.in
CORS_ORIGINS=https://cmrlvault.proudlypresents.in
EOF

echo "Generated .env file:"
cat .env
```

---

## Step 6: Start the Application

```bash
cd /opt/cmrlvault

# Build and start containers
docker compose up -d --build

# Check status
docker compose ps

# View logs
docker compose logs -f
```

---

## Step 7: Verify Deployment

1. **Check containers are running:**
   ```bash
   docker compose ps
   ```

2. **Test the API:**
   ```bash
   curl https://cmrlvault.proudlypresents.in/api/health
   ```

3. **Open in browser:**
   - Frontend: https://cmrlvault.proudlypresents.in
   - API Docs: https://cmrlvault.proudlypresents.in/docs

---

## Useful Commands

```bash
# View logs
docker compose logs -f
docker compose logs -f backend
docker compose logs -f frontend

# Restart services
docker compose restart

# Stop everything
docker compose down

# Rebuild and restart
docker compose down
docker compose up -d --build

# Check disk space
df -h

# Check memory
free -m

# Check running containers
docker ps
```

---

## Troubleshooting

### "Connection refused" error
```bash
# Check if containers are running
docker compose ps

# Check container logs
docker compose logs backend
docker compose logs frontend
```

### Database connection issues
```bash
# Check database container
docker compose logs db

# Connect to database
docker compose exec db psql -U cmrlvault -d cmrlvault
```

### SSL certificate issues
```bash
# Renew certificate manually
sudo certbot renew

# Check certificate status
sudo certbot certificates
```

### Nginx issues
```bash
# Test config
sudo nginx -t

# View error logs
sudo tail -f /var/log/nginx/error.log
```

---

## Auto-Start on Reboot

Docker containers with `restart: always` will auto-start. Verify:

```bash
# Check docker is enabled
sudo systemctl enable docker

# Reboot and verify
sudo reboot
# After reboot, SSH back in and check:
docker compose ps
```

---

## Backup Commands

```bash
# Backup database
docker compose exec db pg_dump -U cmrlvault cmrlvault > backup_$(date +%Y%m%d).sql

# Backup uploads
tar -czvf uploads_backup_$(date +%Y%m%d).tar.gz backend/uploads/
```

---

## Security Checklist

- [x] Firewall enabled (UFW)
- [x] SSL/HTTPS configured
- [x] Rate limiting on API
- [x] Secure random passwords in .env
- [x] Security headers in Nginx
- [ ] Regular backups scheduled
- [ ] Monitoring setup (optional)

---

**Deployed for THIRAN 2026 AI AGENTATHON**
*Competition Code: AIAG 08 | Finals: February 4, 2026*
