# 🚀 MultiWA Deployment Guide (VPS)

This guide explains how to deploy your customized MultiWA instance (including Anti-Ban and Scheduling features) from your local machine to a Virtual Private Server (VPS).

---

## 🛠 Prerequisites

*   **VPS:** Ubuntu 22.04+ (Recommended)
*   **Specs:** Minimum 2GB RAM, 1 vCPU
*   **Docker:** Installed on the VPS
*   **Domain:** (Optional but recommended for SSL)

---

## 🏗 Phase 1: Save Local Changes

Since we've customized the code (added randomized delays and time windows), you must save these changes to your Git repository first.

On your **Local Machine**:
```bash
# 1. Commit your changes
git add .
git commit -m "feat: implement broadcast daily time windows and anti-ban randomized delays"

# 2. Push to your repository (GitHub/GitLab/etc)
git push origin main
```

---

## 🌐 Phase 2: Setup VPS

On your **VPS**:

### 1. Install Docker & Compose
```bash
# Update and install Docker
sudo apt update && sudo apt upgrade -y
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
# Logout and log back in to apply group changes
```

### 2. Clone Your Repository
```bash
git clone https://github.com/YOUR_USERNAME/MultiWA.git
cd MultiWA
```

---

## ⚙️ Phase 3: Configuration

### 1. Create Production Environment
```bash
cp .env.production.example .env
```

### 2. Generate Security Keys
Run these commands and copy the output into your `.env` file:
```bash
openssl rand -base64 32 # Set as JWT_SECRET and JWT_REFRESH_SECRET
openssl rand -hex 32    # Set as ENCRYPTION_KEY
```

### 3. Edit `.env` Values
```bash
nano .env
```
*   **DB_PASSWORD:** Set a strong password.
*   **REDIS_PASSWORD:** Set a strong password.
*   **API_URL:** `http://your-vps-ip:3000` (or `https://api.yourdomain.com`)
*   **ADMIN_URL:** `http://your-vps-ip` (or `https://wa.yourdomain.com`)

---

## 🚀 Phase 4: Launch

### 1. Build and Start Containers
```bash
docker compose -f docker-compose.production.yml up -d --build
```

### 2. Initialize Database
```bash
docker exec multiwa-api npx prisma migrate deploy --schema=packages/database/prisma/schema.prisma
```

### 3. Verify Deployment
Check if the API is responding:
```bash
docker compose -f docker-compose.production.yml logs -f api
```

---

## 🛡 Features & Usage

### Anti-Ban Settings
When creating a **New Broadcast** in the dashboard:
1.  **Daily Time Window:** Set "Start Time" (e.g., 09:00) and "End Time" (e.g., 23:59). The server will automatically pause if it hits the end time and resume the next day.
2.  **Randomized Delay:** Set "Min Delay" and "Max Delay" in seconds. The system will wait a random amount of time between each message to mimic human behavior.

### Maintenance
*   **Update Code:** `git pull origin main` then rebuild with `docker compose up -d --build`.
*   **View Logs:** `docker compose logs -f`
*   **Restart:** `docker compose restart`

---

## 🔒 Security (Recommended)

To enable **HTTPS (SSL)**:
1.  Obtain certificates (e.g., via Certbot).
2.  Place `fullchain.pem` and `privkey.pem` in `docker/nginx/ssl/`.
3.  Uncomment the HTTPS section in `docker/nginx/nginx.conf`.
4.  Restart Nginx: `docker compose restart nginx`.
