#!/bin/bash
# CMRLVault AI 2.0 - Start Application

set -e

cd /opt/cmrlvault

echo "=========================================="
echo "Starting CMRLVault AI 2.0"
echo "=========================================="

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    echo "📝 Creating .env file..."
    cat > .env <<EOF
# Database
POSTGRES_USER=cmrlvault
POSTGRES_PASSWORD=$(openssl rand -base64 32 | tr -dc 'a-zA-Z0-9' | head -c 32)
POSTGRES_DB=cmrlvault

# Backend
JWT_SECRET=$(openssl rand -base64 64 | tr -dc 'a-zA-Z0-9' | head -c 64)
DATABASE_URL=postgresql://cmrlvault:\${POSTGRES_PASSWORD}@db:5432/cmrlvault

# n8n Agents
N8N_BASE_URL=https://cmrlvaultai.proudlypresents.in

# CORS
CORS_ORIGINS=https://cmrlvault.proudlypresents.in,http://localhost:3000
EOF
    echo "✅ .env file created with secure random passwords"
fi

# Pull latest images and start
echo "🐳 Starting Docker containers..."
docker compose down 2>/dev/null || true
docker compose pull
docker compose up -d --build

# Wait for services to be ready
echo "⏳ Waiting for services to start..."
sleep 10

# Check if services are running
echo "🔍 Checking service health..."
docker compose ps

echo ""
echo "=========================================="
echo "✅ CMRLVault AI 2.0 is running!"
echo ""
echo "🌐 Frontend: https://cmrlvault.proudlypresents.in"
echo "📡 API Docs: https://cmrlvault.proudlypresents.in/docs"
echo ""
echo "📊 View logs: docker compose logs -f"
echo "🔄 Restart:   docker compose restart"
echo "🛑 Stop:      docker compose down"
echo "=========================================="
