#!/bin/bash

# ==============================================
# سكريبت إعداد المشروع السريع
# ==============================================

echo "🚀 بدء إعداد المشروع..."

# ألوان للرسائل
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# التحقق من Bun
if ! command -v bun &> /dev/null; then
    echo -e "${YELLOW}📦 Bun غير مثبت. جاري التثبيت...${NC}"
    curl -fsSL https://bun.sh/install | bash
    source ~/.bashrc 2>/dev/null || source ~/.bash_profile 2>/dev/null || true
fi

# التحقق من ملف .env
if [ ! -f .env ]; then
    echo -e "${YELLOW}⚠️  ملف .env غير موجود!${NC}"
    echo "📝 إنشاء ملف .env من المثال..."
    
    if [ -f .env.example ]; then
        cp .env.example .env
        echo -e "${GREEN}✅ تم إنشاء ملف .env${NC}"
        echo -e "${YELLOW}✏️  يرجى تعديل ملف .env بمعلومات قاعدة البيانات الصحيحة${NC}"
        echo ""
        echo "المتغيرات المطلوبة:"
        echo "  - DATABASE_URL: رابط قاعدة البيانات (مع pgbouncer)"
        echo "  - DIRECT_URL: رابط قاعدة البيانات المباشر"
        echo "  - JWT_SECRET: مفتاح التشفير (32+ حرف)"
        echo ""
        echo "بعد تعديل الملف، شغل السكريبت مرة أخرى"
        exit 1
    else
        echo -e "${RED}❌ ملف .env.example غير موجود${NC}"
        exit 1
    fi
fi

# تثبيت التبعيات
echo -e "${GREEN}📦 تثبيت التبعيات...${NC}"
bun install

# إعداد قاعدة البيانات
echo -e "${GREEN}🗄️  إعداد قاعدة البيانات...${NC}"
bun run db:generate
bun run db:push

# بناء المشروع
echo -e "${GREEN}🔨 بناء المشروع...${NC}"
bun run build

echo ""
echo -e "${GREEN}✅ الإعداد مكتمل!${NC}"
echo ""
echo "🚀 للتشغيل في وضع التطوير:"
echo "   bun run dev"
echo ""
echo "🚀 للتشغيل في وضع الإنتاج:"
echo "   bun run start"
echo ""
