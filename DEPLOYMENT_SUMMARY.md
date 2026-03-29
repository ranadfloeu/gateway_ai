# 📋 ملخص النشر - Deployment Summary

## 🚀 خطوات النشر السريع

### 1. إعداد قاعدة البيانات (Supabase - مجاني)

1. اذهب إلى: https://supabase.com
2. أنشئ مشروع جديد
3. انتظر حتى يكتمل الإعداد (دقيقة تقريباً)
4. اذهب إلى **Settings** > **Database**
5. انسخ **Connection string (URI)**

### 2. الحصول على روابط قاعدة البيانات

من Supabase ستحصل على رابط مثل:
```
postgresql://postgres.xxxxx:PASSWORD@aws-0-region.pooler.supabase.com:5432/postgres
```

**DATABASE_URL** (مع pgbouncer للتجمعات):
```
postgresql://postgres.xxxxx:PASSWORD@aws-0-region.pooler.supabase.com:6543/postgres?pgbouncer=true
```

**DIRECT_URL** (مباشر للعمليات الحساسة):
```
postgresql://postgres.xxxxx:PASSWORD@aws-0-region.pooler.supabase.com:5432/postgres
```

### 3. إنشاء JWT Secret

```bash
# Linux/Mac
openssl rand -base64 32

# أو أي نص عشوائي 32+ حرف
```

### 4. متغيرات البيئة المطلوبة

```env
DATABASE_URL="postgresql://postgres.xxxxx:PASSWORD@aws-0-region.pooler.supabase.com:6543/postgres?pgbouncer=true"
DIRECT_URL="postgresql://postgres.xxxxx:PASSWORD@aws-0-region.pooler.supabase.com:5432/postgres"
JWT_SECRET="your-secret-key-minimum-32-characters-long"
NODE_ENV="production"
```

### 5. أوامر النشر

```bash
# تثبيت التبعيات
bun install

# إعداد قاعدة البيانات
bun run db:push

# بناء المشروع
bun run build

# تشغيل الإنتاج
bun run start
```

---

## 🌐 النشر على Vercel

### الخطوات:
1. ارفع المشروع إلى GitHub
2. اذهب إلى vercel.com
3. اضغط **New Project**
4. اختر المستودع
5. أضف متغيرات البيئة
6. اضغط **Deploy**

### متغيرات البيئة في Vercel:
```
DATABASE_URL = postgresql://...
DIRECT_URL = postgresql://...
JWT_SECRET = your-secret-key
NODE_ENV = production
```

---

## 🐳 النشر باستخدام Docker

```bash
# بناء وتشغيل
docker-compose up -d

# أو يدوياً
docker build -t my-app .
docker run -d -p 3000:3000 \
  -e DATABASE_URL="..." \
  -e DIRECT_URL="..." \
  -e JWT_SECRET="..." \
  my-app
```

---

## 🖥️ النشر على VPS

```bash
# 1. تثبيت المتطلبات
curl -fsSL https://bun.sh/install | bash
sudo npm install -g pm2

# 2. رفع المشروع
git clone <repo>
cd my-project

# 3. إنشاء .env
nano .env

# 4. تثبيت وبناء
bun install
bun run db:push
bun run build

# 5. تشغيل مع PM2
pm2 start "bun run start" --name app
pm2 save
pm2 startup
```

---

## 📞 المدفوعات (CryptAPI)

لتفعيل المدفوعات بالعملات الرقمية:

1. سجل في https://cryptapi.io
2. احصل على المفاتيح من Dashboard
3. أضف للمتغيرات:
```env
CRYPTAPI_PUBLIC_KEY="your-public-key"
CRYPTAPI_PRIVATE_KEY="your-private-key"
```

---

## ✅ قائمة التحقق قبل النشر

- [ ] قاعدة بيانات PostgreSQL جاهزة
- [ ] DATABASE_URL و DIRECT_URL مكونين
- [ ] JWT_SECRET مكون (32+ حرف)
- [ ] `bun run db:push` تم تشغيله
- [ ] `bun run build` نجح
- [ ] المتغيرات مضافة في منصة الاستضافة

---

## 🔧 استكشاف الأخطاء

| المشكلة | الحل |
|---------|------|
| خطأ اتصال بقاعدة البيانات | تحقق من كلمة المرور والـ IP المسموح |
| خطأ prepared statement | استخدم DIRECT_URL بدون pgbouncer |
| خطأ JWT | تأكد أن المفتاح 32+ حرف |
| المشروع لا يعمل | تحقق من السجلات: `pm2 logs` |

---

## 📁 الملفات المهمة

| الملف | الوصف |
|-------|-------|
| `.env.example` | مثال لمتغيرات البيئة |
| `DEPLOYMENT.md` | دليل النشر الكامل |
| `Dockerfile` | ملف Docker |
| `docker-compose.yml` | إعدادات Docker Compose |
| `ecosystem.config.js` | إعدادات PM2 |
| `setup.sh` | سكريبت الإعداد السريع |

---

**تم إنشاء هذا الملخص لتسهيل عملية النشر! 🎉**
