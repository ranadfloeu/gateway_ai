#!/bin/bash
cd /home/z/my-project

# Write correct .env file with Supabase credentials
cat > /home/z/my-project/.env << 'ENVEOF'
DATABASE_URL=postgresql://postgres.bhbownuyopiuznawdpcv:8gExeQcRmNHReCnS@aws-1-eu-west-1.pooler.supabase.com:6543/postgres
DIRECT_URL=postgresql://postgres.bhbownuyopiuznawdpcv:8gExeQcRmNHReCnS@aws-1-eu-west-1.pooler.supabase.com:5432/postgres
JWT_SECRET=your-super-secret-jwt-key-change-in-production-2024
SUPABASE_URL=https://bhbownuyopiuznawdpcv.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJoYm93bnV5b3BpdXpuYXdkcGN2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM5NTkwNzksImV4cCI6MjA4OTUzNTA3OX0.04cyVKmIO_HPP6PfR-6jTD87FWVJeGuMeU65eM6Rm1w
NEXT_PUBLIC_APP_URL=http://localhost:3000
ENVEOF

export DATABASE_URL="postgresql://postgres.bhbownuyopiuznawdpcv:8gExeQcRmNHReCnS@aws-1-eu-west-1.pooler.supabase.com:6543/postgres"
export DIRECT_URL="postgresql://postgres.bhbownuyopiuznawdpcv:8gExeQcRmNHReCnS@aws-1-eu-west-1.pooler.supabase.com:5432/postgres"
export JWT_SECRET="your-super-secret-jwt-key-change-in-production-2024"

echo "[DEV] Installing dependencies..."
bun install

echo "[DEV] Generating Prisma client..."
bunx prisma generate

echo "[DEV] Starting development server..."
exec bun run dev
