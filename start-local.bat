@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

echo.
echo 🚀 بدء إعداد المشروع للتشغيل المحلي...
echo.

:: التحقق من Bun
echo 📦 التحقق من Bun...
where bun >nul 2>&1
if %errorlevel% neq 0 (
    echo Bun غير مثبت.
    echo يمكنك تثبيته من: https://bun.sh
    echo أو استخدام npm بدلاً من bun
    pause
    exit /b 1
)
echo ✓ Bun مثبت

:: التحقق من ملف .env
echo.
echo 📝 التحقق من ملف .env...
if exist .env (
    echo ✓ ملف .env موجود
) else (
    echo ⚠️ ملف .env غير موجود
    if exist .env.example (
        echo    جاري إنشاء .env من .env.example...
        copy .env.example .env >nul
        echo ✓ تم إنشاء .env
        echo    ⚠️ يرجى تعديل .env بمعلومات قاعدة البيانات الخاصة بك!
    ) else (
        echo    ✗ لا يوجد ملف .env.example
        pause
        exit /b 1
    )
)

:: تثبيت التبعيات
echo.
echo 📦 تثبيت التبعيات...
bun install

:: توليد Prisma Client
echo.
echo 🔧 توليد Prisma Client...
bun run db:generate

:: إعداد قاعدة البيانات
echo.
echo 🗄️ إعداد جداول قاعدة البيانات...
bun run db:push

echo.
echo ✅ الإعداد مكتمل!
echo.
echo 🎉 المشروع جاهز للتشغيل!
echo    للتشغيل: bun run dev
echo    المنفذ: http://localhost:3000
echo.
pause
