# Server Deployment Guide

To install and run this monorepo on your own server (like an Ubuntu VPS from DigitalOcean, AWS EC2, or Hetzner), the most reliable method is to use **Docker**.

Here is a step-by-step guide to get your application running in production.

## Prerequisites on your Server
Before you begin, SSH into your server and ensure you have the following installed:
1. **Node.js & npm**
2. **Git**
3. **Docker & Docker Compose**

---

## Step 1: Clone the Repository
SSH into your server and clone your code repository.
```bash
git clone https://github.com/Subhan-Haider/database.git
cd database
```

## Step 2: Update the Database for Production (Important)
By default, the project uses a local SQLite file (`dev.db`). For a production server, it is highly recommended to use **PostgreSQL**.

1. Open `packages/db/prisma/schema.prisma`
2. Change the provider from `"sqlite"` to `"postgresql"`:
```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
```

## Step 3: Configure Environment Variables
Create a `.env` file in the root of your project:
```bash
nano .env
```
Add your production secrets:
```env
# Database
DATABASE_URL="postgresql://hadith_admin:hadith_password@localhost:5432/hadith_db"

# API & Auth Secrets
JWT_SECRET="generate_a_very_long_random_string_here"
NEXTAUTH_SECRET="generate_another_long_random_string_here"
NEXTAUTH_URL="http://your-server-ip-or-domain:3000"

# Email (SMTP)
SMTP_HOST="smtp.yourprovider.com"
SMTP_PORT="587"
SMTP_USER="your-email@example.com"
SMTP_PASS="your-email-password"
```

## Step 4: Update `docker-compose.yml`
You already have a `docker-compose.yml` file that sets up PostgreSQL. We should update it to also run your API and Admin panel.

Update your `docker-compose.yml` to look like this:
```yaml
version: '3.8'

services:
  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_USER: hadith_admin
      POSTGRES_PASSWORD: hadith_password
      POSTGRES_DB: hadith_db
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
    restart: unless-stopped

  api:
    build: 
      context: .
      dockerfile: Dockerfile.api
    environment:
      - DATABASE_URL=postgresql://hadith_admin:hadith_password@postgres:5432/hadith_db
    ports:
      - "4000:4000"
    depends_on:
      - postgres
    restart: unless-stopped

  admin:
    build:
      context: .
      dockerfile: Dockerfile.admin
    environment:
      - DATABASE_URL=postgresql://hadith_admin:hadith_password@postgres:5432/hadith_db
    ports:
      - "3000:3000"
    depends_on:
      - postgres
    restart: unless-stopped

volumes:
  pgdata:
```

## Step 5: Install Dependencies & Push Schema
First, install dependencies and generate the Prisma client for the production database:
```bash
npm install
npm run db:push
```

## Step 6: Build and Run
Start your entire stack in the background using Docker Compose:
```bash
docker compose up -d --build
```

## Step 7: Connecting Your Domain(s) using Nginx

To connect your domain(s) to the Docker containers running on your server, you need a **Reverse Proxy**. Nginx is the industry standard for this.

You have two main choices for domains:

### Option A: 2 Different Domains / Subdomains (Recommended)
This separates your concerns. 
- Admin Panel: `admin.yourdomain.com` -> routes to Port `3000`
- API Server: `api.yourdomain.com` -> routes to Port `4000`

**Nginx Configuration for Option A:**
Create a file at `/etc/nginx/sites-available/hadith`:
```nginx
server {
    listen 80;
    server_name admin.yourdomain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}

server {
    listen 80;
    server_name api.yourdomain.com;

    location / {
        proxy_pass http://localhost:4000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

### Option B: 1 Single Domain
Both apps run on the same domain. The Next.js app handles the root (`/`), and the Express API handles the `/api` path.
- Admin Panel: `yourdomain.com` -> routes to Port `3000`
- API Server: `yourdomain.com/api/v1` -> routes to Port `4000`

**Nginx Configuration for Option B:**
Create a file at `/etc/nginx/sites-available/hadith`:
```nginx
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;

    # Route /api to the Express Backend (Port 4000)
    location /api/ {
        proxy_pass http://localhost:4000/api/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    # Route everything else to the Next.js Admin app (Port 3000)
    location / {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

### Enabling the Domain and SSL
Regardless of which option you chose, run these commands on your server to enable the configuration and secure it with a free SSL certificate:

```bash
# Enable the Nginx site
sudo ln -s /etc/nginx/sites-available/hadith /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx

# Install Certbot for SSL
sudo apt install certbot python3-certbot-nginx

# Request and apply SSL Certificates
sudo certbot --nginx
```

---

> [!TIP]
> **Production Best Practices (Next Steps):**
> - Ensure you have pointed your DNS A-records in your domain registrar (like GoDaddy, Namecheap, or Cloudflare) to your Server's IP address before running Certbot.
> - Auth features (like NextAuth) usually require HTTPS to function properly in production browsers.
