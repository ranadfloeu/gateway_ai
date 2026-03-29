#!/bin/bash

# ==============================================
# سكريبت النشر على الإنتاج
# ==============================================

echo "🚀 بدء النشر على الإنتاج..."

# ألوان للرسائل
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# التحقق من متغيرات البيئة المطلوبة
if [ -z "$DATABASE_URL" ]; then
    echo -e "${RED}❌ DATABASE_URL غير محدد${NC}"
    exit 1
fi

if [ -z "$DIRECT_URL" ]; then
    echo -e "${RED}❌ DIRECT_URL غير محدد${NC}"
    exit 1
fi

if [ -z "$JWT_SECRET" ]; then
    echo -e "${RED}❌ JWT_SECRET غير محدد${NC}"
    exit 1
fi

# تثبيت التبعيات
echo -e "${GREEN}📦 تثبيت التبعيات...${NC}"
bun install --frozen-lockfile

# إعداد قاعدة البيانات
echo -e "${GREEN}🗄️  إعداد قاعدة البيانات...${NC}"
bun run db:generate
bun run db:push

# بناء المشروع
echo -e "${GREEN}🔨 بناء المشروع...${NC}"
NODE_ENV=production bun run build

echo ""
echo -e "${GREEN}✅ البناء مكتمل!${NC}"
echo ""
echo "للتشغيل:"
echo "   NODE_ENV=production bun run start"
echo ""
