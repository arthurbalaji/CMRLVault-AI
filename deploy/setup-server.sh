#!/bin/bash
# CMRLVault AI 2.0 - AWS Lightsail Ubuntu 22 Setup Script
# Domain: cmrlvault.proudlypresents.in
# Static IP: 13.202.244.201

set -e

echo "=========================================="
echo "CMRLVault AI 2.0 - Server Setup"
echo "=========================================="

# Update system
echo "📦 Updating system packages..."
sudo apt update && sudo apt upgrade -y

# Install essential packages
echo "📦 Installing essential packages..."
sudo apt install -y \
    apt-transport-https \
    ca-certificates \
    curl \
    gnupg \
    lsb-release \
    git \
    ufw \
    certbot \
    python3-certbot-nginx

# Install Docker
echo "🐳 Installing Docker..."
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /usr/share/keyrings/docker-archive-keyring.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/docker-archive-keyring.gpg] https://download.docker.com/linux/ubuntu $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# Add current user to docker group
sudo usermod -aG docker $USER

# Install Nginx
echo "🌐 Installing Nginx..."
sudo apt install -y nginx

# Configure firewall
echo "🔥 Configuring firewall..."
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw --force enable

# Create project directory
echo "📁 Creating project directory..."
sudo mkdir -p /opt/cmrlvault
sudo chown $USER:$USER /opt/cmrlvault

echo "=========================================="
echo "✅ Server setup complete!"
echo ""
echo "Next steps:"
echo "1. Log out and log back in (for docker group)"
echo "2. Upload project files to /opt/cmrlvault"
echo "3. Run: cd /opt/cmrlvault && ./deploy/configure-nginx.sh"
echo "=========================================="
