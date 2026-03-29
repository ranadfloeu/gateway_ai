#!/bin/bash

# سكريبت تشغيل المشروع محلياً
# Local Development Startup Script

echo "🚀 بدء إعداد المشروع للتشغيل المحلي..."
echo ""

# ألوان للإخراج
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# التحقق من Bun
echo -e "${BLUE}📦 التحقق من Bun...${NC}"
if ! command -v bun &> /dev/null; then
    echo -e "${YELLOW}Bun غير مثبت. جاري التثبيت...${NC}"
    curl -fsSL https://bun.sh/install | bash
    source ~/.bashrc 2>/dev/null || source ~/.zshrc 2>/dev/null
fi
echo -e "${GREEN}✓ Bun مثبت${NC}"

# التحقق من PostgreSQL
echo ""
echo -e "${BLUE}🗄️  التحقق من PostgreSQL...${NC}"
if command -v psql &> /dev/null; then
    echo -e "${GREEN}✓ PostgreSQL مثبت${NC}"
else
    echo -e "${YELLOW}⚠️  PostgreSQL غير مثبت${NC}"
    echo -e "${YELLOW}   يمكنك تثبيته من: https://www.postgresql.org/download/${NC}"
    echo -e "${YELLOW}   أو استخدام Docker: docker run -d -p 5432:5432 -e POSTGRES_PASSWORD=password postgres${NC}"
fi

# التحقق من ملف .env
echo ""
echo -e "${BLUE}📝 التحقق من ملف .env...${NC}"
if [ -f .env ]; then
    echo -e "${GREEN}✓ ملف .env موجود${NC}"
else
    echo -e "${YELLOW}⚠️  ملف .env غير موجود${NC}"
    if [ -f .env.example ]; then
        echo -e "${BLUE}   جاري إنشاء .env من .env.example...${NC}"
        cp .env.example .env
        echo -e "${GREEN}✓ تم إنشاء .env${NC}"
        echo -e "${YELLOW}   ⚠️  يرجى تعديل .env بمعلومات قاعدة البيانات الخاصة بك!${NC}"
    else
        echo -e "${RED}   ✗ لا يوجد ملف .env.example${NC}"
        exit 1
    fi
fi

# تثبيت التبعيات
echo ""
echo -e "${BLUE}📦 تثبيت التبعيات...${NC}"
bun install

# توليد Prisma Client
echo ""
echo -e "${BLUE}🔧 توليد Prisma Client...${NC}"
bun run db:generate

# التحقق من الاتصال بقاعدة البيانات
echo ""
echo -e "${BLUE}🗄️  التحقق من الاتصال بقاعدة البيانات...${NC}"
if bunx prisma db pull &> /dev/null; then
    echo -e "${GREEN}✓ اتصال قاعدة البيانات ناجح${NC}"
else
    echo -e "${YELLOW}⚠️  لا يمكن الاتصال بقاعدة البيانات${NC}"
    echo -e "${YELLOW}   تأكد من:${NC}"
    echo -e "${YELLOW}   1. PostgreSQL يعمل${NC}"
    echo -e "${YELLOW}   2. DATABASE_URL صحيح في .env${NC}"
    echo ""
    read -p "هل تريد المتابعة على أي حال؟ (y/n): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

# إعداد قاعدة البيانات
echo ""
echo -e "${BLUE}🗄️  إعداد جداول قاعدة البيانات...${NC}"
bun run db:push

# بناء المشروع
echo ""
read -p "هل تريد بناء المشروع للإنتاج؟ (y/n, الافتراضي: n): " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo -e "${BLUE}🔨 بناء المشروع...${NC}"
    bun run build
    echo ""
    echo -e "${GREEN}✅ البناء مكتمل!${NC}"
    echo -e "${GREEN}   للتشغيل: bun run start${NC}"
else
    echo ""
    echo -e "${GREEN}✅ الإعداد مكتمل!${NC}"
    echo -e "${GREEN}   للتشغيل في وضع التطوير: bun run dev${NC}"
fi

echo ""
echo -e "${GREEN}🎉 المشروع جاهز للتشغيل!${NC}"
echo -e "${BLUE}   المنفذ: http://localhost:3000${NC}"
echo ""
