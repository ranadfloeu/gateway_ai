# 🚀 دليل النشر والتشغيل الكامل

## 📋 المحتويات
- [متطلبات التشغيل](#متطلبات-التشغيل)
- [التشغيل المحلي](#التشغيل-المحلي)
- [متغيرات البيئة](#متغيرات-البيئة)
- [إعداد قاعدة البيانات](#إعداد-قاعدة-البيانات)
- [النشر على Vercel](#النشر-على-vercel)
- [النشر على Railway](#النشر-على-railway)
- [النشر على Docker](#النشر-على-docker)
- [النشر على VPS/سيرفر خاص](#النشر-على-vpsسيرفر-خاص)
- [استكشاف الأخطاء](#استكشاف-الأخطاء)

---

## متطلبات التشغيل

- **Node.js** 18+ أو **Bun** (موصى به)
- **PostgreSQL** قاعدة بيانات
- **Git**

---

## التشغيل المحلي

### 1. استنساخ المشروع
```bash
git clone <repository-url>
cd my-project
```

### 2. تثبيت التبعيات
```bash
# باستخدام Bun (موصى به)
bun install

# أو باستخدام npm
npm install
```

### 3. إعداد متغيرات البيئة
```bash
# إنشاء ملف .env من المثال
cp .env.example .env

# تعديل الملف
nano .env
```

### 4. إعداد قاعدة البيانات
```bash
# إنشاء الجداول
bun run db:push

# (اختياري) إضافة بيانات أولية
bun run db:seed
```

### 5. تشغيل المشروع
```bash
# وضع التطوير
bun run dev

# المشروع سيعمل على: http://localhost:3000
```

### 6. بناء المشروع للإنتاج
```bash
# بناء المشروع
bun run build

# تشغيل الإنتاج
bun run start
```

---

## متغيرات البيئة

### المتغيرات المطلوبة

| المتغير | الوصف | مثال |
|---------|-------|------|
| `DATABASE_URL` | رابط قاعدة البيانات (Pool) | `postgresql://user:pass@host:6543/db?pgbouncer=true` |
| `DIRECT_URL` | رابط قاعدة البيانات المباشر | `postgresql://user:pass@host:5432/db` |
| `JWT_SECRET` | مفتاح التشفير JWT | `super-secret-key-min-32-chars` |

### المتغيرات الاختيارية

| المتغير | الوصف |
|---------|-------|
| `NODE_ENV` | البيئة (`development` / `production`) |
| `NEXT_PUBLIC_APP_URL` | رابط التطبيق |
| `CRYPTAPI_PUBLIC_KEY` | مفتاح CryptAPI العام |
| `CRYPTAPI_PRIVATE_KEY` | مفتاح CryptAPI الخاص |
| `OPENAI_API_KEY` | مفتاح OpenAI |
| `ANTHROPIC_API_KEY` | مفتاح Anthropic |

### مثال كامل لملف .env
```env
# قاعدة البيانات
DATABASE_URL="postgresql://postgres:password@db.xxxxx.supabase.co:6543/postgres?pgbouncer=true"
DIRECT_URL="postgresql://postgres:password@db.xxxxx.supabase.co:5432/postgres"

# JWT Secret (32+ حرف)
JWT_SECRET="your-super-secret-key-here-minimum-32-characters-long"

# بيئة التشغيل
NODE_ENV="production"

# رابط التطبيق
NEXT_PUBLIC_APP_URL="https://your-app.com"

# CryptAPI (للمدفوعات)
CRYPTAPI_PUBLIC_KEY="your-cryptapi-public-key"
CRYPTAPI_PRIVATE_KEY="your-cryptapi-private-key"
```

---

## إعداد قاعدة البيانات

### 🔹 Supabase (موصى به - مجاني)

1. اذهب إلى [supabase.com](https://supabase.com)
2. أنشئ مشروع جديد
3. انتظر حتى يكتمل إنشاء المشروع
4. اذهب إلى **Settings** > **Database**
5. انسخ **Connection string** من قسم **Connection string** > **URI**
6. استبدل `[YOUR-PASSWORD]` بكلمة مرور قاعدة البيانات

**مثال:**
```
# DATABASE_URL (مع pgbouncer)
postgresql://postgres.xxxxx:PASSWORD@aws-0-region.pooler.supabase.com:6543/postgres?pgbouncer=true

# DIRECT_URL (مباشر)
postgresql://postgres.xxxxx:PASSWORD@aws-0-region.pooler.supabase.com:5432/postgres
```

### 🔹 Neon (مجاني)

1. اذهب إلى [neon.tech](https://neon.tech)
2. أنشئ مشروع جديد
3. انسخ **Connection string**
4. أضف `?pgbouncer=true` لـ DATABASE_URL

**مثال:**
```
DATABASE_URL="postgresql://user:pass@ep-xxxxx.us-east-2.aws.neon.tech/dbname?pgbouncer=true"
DIRECT_URL="postgresql://user:pass@ep-xxxxx.us-east-2.aws.neon.tech/dbname"
```

### 🔹 Railway

1. اذهب إلى [railway.app](https://railway.app)
2. أنشئ مشروع جديد
3. أضف PostgreSQL من **Plugins**
4. انسخ المتغيرات من **Variables** tab

---

## النشر على Vercel

### الطريقة الأولى: عبر GitHub (موصى به)

1. **رفع المشروع إلى GitHub:**
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/username/repo.git
   git push -u origin main
   ```

2. **النشر على Vercel:**
   - اذهب إلى [vercel.com](https://vercel.com)
   - اضغط **"New Project"**
   - اختر المستودع من GitHub
   - أضف متغيرات البيئة في **Settings** > **Environment Variables**
   - اضغط **"Deploy"**

### متغيرات البيئة المطلوبة في Vercel:

```
DATABASE_URL=postgresql://...
DIRECT_URL=postgresql://...
JWT_SECRET=your-secret-key-32-chars
NODE_ENV=production
```

### ⚠️ ملاحظة مهمة لـ Vercel:
- Vercel يدعم **Serverless Functions** فقط
- لا يدعم WebSocket المستمر
- الجلسات تعمل بشكل طبيعي مع JWT

---

## النشر على Railway

### 1. عبر Railway CLI

```bash
# تثبيت Railway CLI
npm i -g @railway/cli

# تسجيل الدخول
railway login

# إنشاء مشروع جديد
railway init

# إضافة PostgreSQL
railway add --plugin postgresql

# النشر
railway up
```

### 2. عبر الويب

1. اذهب إلى [railway.app](https://railway.app)
2. اضغط **"New Project"**
3. اختر **"Deploy from GitHub repo"**
4. اختر المستودع
5. أضف PostgreSQL من **Plugins**
6. أضف متغيرات البيئة

### ملف railway.toml (اختياري)

```toml
[build]
builder = "nixpacks"

[deploy]
startCommand = "bun run start"
healthcheckPath = "/api/health"
healthcheckTimeout = 100
restartPolicyType = "on_failure"
restartPolicyMaxRetries = 10
```

---

## النشر على Docker

### 1. التشغيل مع docker-compose

```bash
# بناء وتشغيل
docker-compose up -d

# عرض السجلات
docker-compose logs -f
```

### 2. التشغيل يدوياً

```bash
# بناء الصورة
docker build -t my-app .

# تشغيل الحاوية
docker run -d \
  -p 3000:3000 \
  -e DATABASE_URL="postgresql://..." \
  -e DIRECT_URL="postgresql://..." \
  -e JWT_SECRET="your-secret-key" \
  --name my-app \
  my-app
```

### docker-compose.yml

```yaml
version: '3.8'

services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - DATABASE_URL=postgresql://postgres:password@db:5432/mydb?pgbouncer=true
      - DIRECT_URL=postgresql://postgres:password@db:5432/mydb
      - JWT_SECRET=your-secret-key-32-chars-minimum
      - NODE_ENV=production
    depends_on:
      - db
    restart: unless-stopped

  db:
    image: postgres:15-alpine
    environment:
      - POSTGRES_USER=postgres
      - POSTGRES_PASSWORD=password
      - POSTGRES_DB=mydb
    volumes:
      - postgres_data:/var/lib/postgresql/data
    restart: unless-stopped

volumes:
  postgres_data:
```

---

## النشر على VPS/سيرفر خاص

### 1. إعداد السيرفر

```bash
# تحديث النظام
sudo apt update && sudo apt upgrade -y

# تثبيت Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# أو تثبيت Bun
curl -fsSL https://bun.sh/install | bash
source ~/.bashrc

# تثبيت PostgreSQL
sudo apt install -y postgresql postgresql-contrib

# تثبيت PM2 (لإدارة العمليات)
sudo npm install -g pm2

# تثبيت Nginx (كـ reverse proxy)
sudo apt install -y nginx
```

### 2. إعداد PostgreSQL

```bash
# الدخول إلى PostgreSQL
sudo -u postgres psql

# إنشاء مستخدم وقاعدة بيانات
CREATE USER myuser WITH PASSWORD 'mypassword';
CREATE DATABASE mydb OWNER myuser;
GRANT ALL PRIVILEGES ON DATABASE mydb TO myuser;
\q
```

### 3. رفع المشروع

```bash
# باستخدام Git
git clone <repository-url>
cd my-project

# أو باستخدام SCP
scp -r ./my-project user@server:/var/www/
```

### 4. تثبيت وتشغيل

```bash
cd /var/www/my-project

# تثبيت التبعيات
bun install

# إنشاء ملف .env
nano .env
# أضف متغيرات البيئة

# إعداد قاعدة البيانات
bun run db:push

# بناء المشروع
bun run build

# تشغيل باستخدام PM2
pm2 start "bun run start" --name "my-app"

# حفظ إعدادات PM2
pm2 save
pm2 startup
```

### 5. إعداد Nginx

```bash
# إنشاء ملف التكوين
sudo nano /etc/nginx/sites-available/my-app
```

**المحتوى:**
```nginx
server {
    listen 80;
    server_name your-domain.com www.your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        
        # للـ WebSocket
        proxy_read_timeout 86400;
    }
}
```

```bash
# تفعيل الموقع
sudo ln -s /etc/nginx/sites-available/my-app /etc/nginx/sites-enabled/

# اختبار التكوين
sudo nginx -t

# إعادة تشغيل Nginx
sudo systemctl restart nginx
```

### 6. تفعيل HTTPS (SSL) مجاناً

```bash
# تثبيت Certbot
sudo apt install -y certbot python3-certbot-nginx

# الحصول على شهادة SSL
sudo certbot --nginx -d your-domain.com -d www.your-domain.com

# التجديد التلقائي
sudo certbot renew --dry-run
```

---

## استكشاف الأخطاء

### خطأ في الاتصال بقاعدة البيانات

```bash
# التحقق من الاتصال
psql $DATABASE_URL

# أو باستخدام Prisma
bunx prisma db pull
```

**الأسباب الشائعة:**
1. كلمة مرور خاطئة في Connection string
2. IP غير مسموح له بالوصول (تحقق من إعدادات Supabase/Neon)
3. المنفذ الخاطئ (6543 لـ pgbouncer، 5432 للمباشر)

### خطأ "prepared statement does not exist"

**الحل:** تأكد من استخدام `DIRECT_URL` بشكل صحيح:
- `DATABASE_URL` مع `?pgbouncer=true` للتجمعات
- `DIRECT_URL` بدون pgbouncer للاتصال المباشر

### خطأ في JWT

```bash
# تأكد أن JWT_SECRET طويل بما فيه الكفاية (32+ حرف)
echo $JWT_SECRET | wc -c
```

### خطأ في البناء

```bash
# مسح الكاش وإعادة البناء
rm -rf .next node_modules
bun install
bun run build
```

### المشروع لا يعمل بعد النشر

1. تحقق من السجلات:
   ```bash
   # PM2
   pm2 logs my-app
   
   # Docker
   docker-compose logs -f
   ```

2. تحقق من متغيرات البيئة
3. تحقق من قاعدة البيانات

---

## أوامر مفيدة

```bash
# تشغيل قاعدة البيانات
bun run db:push        # إنشاء/تحديث الجداول
bun run db:generate    # إنشاء Prisma Client
bun run db:migrate     # تشغيل المهاجرات
bun run db:seed        # إضافة بيانات أولية

# التشغيل
bun run dev            # وضع التطوير
bun run build          # بناء للإنتاج
bun run start          # تشغيل الإنتاج
bun run lint           # فحص الكود

# PM2
pm2 start "bun run start" --name "app"
pm2 stop app
pm2 restart app
pm2 logs app
pm2 monit
```

---

## معلومات المشروع

- **Framework:** Next.js 16
- **Database:** PostgreSQL (Prisma ORM)
- **Runtime:** Bun / Node.js
- **Styling:** Tailwind CSS + shadcn/ui
- **Authentication:** JWT (365 يوم)

---

## الدعم

للمساعدة أو الإبلاغ عن مشاكل:
- افتح Issue في GitHub
- تواصل عبر البريد الإلكتروني

---

**تم إنشاء هذا الدليل لمساعدتك في تشغيل ونشر المشروع بسهولة! 🎉**
