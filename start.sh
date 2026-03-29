#!/bin/bash
# Auto-restart server script
cd /home/z/my-project

export DATABASE_URL="postgresql://postgres.bhbownuyopiuznawdpcv:8gExeQcRmNHReCnS@aws-1-eu-west-1.pooler.supabase.com:6543/postgres?pgbouncer=true"
export DIRECT_URL="postgresql://postgres.bhbownuyopiuznawdpcv:8gExeQcRmNHReCnS@aws-1-eu-west-1.pooler.supabase.com:5432/postgres"
export JWT_SECRET="your-super-secret-jwt-key-change-in-production-2024"

while true; do
    echo "Starting Next.js server..."
    bun run dev
    echo "Server stopped. Restarting in 1 second..."
    sleep 1
done
