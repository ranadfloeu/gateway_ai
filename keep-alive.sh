#!/bin/bash
# Keep-alive script for the dev server

export DATABASE_URL="postgresql://postgres.bhbownuyopiuznawdpcv:8gExeQcRmNHReCnS@aws-1-eu-west-1.pooler.supabase.com:6543/postgres?pgbouncer=true"
export DIRECT_URL="postgresql://postgres.bhbownuyopiuznawdpcv:8gExeQcRmNHReCnS@aws-1-eu-west-1.pooler.supabase.com:5432/postgres"
export JWT_SECRET="your-super-secret-jwt-key-change-in-production-2024"

cd /home/z/my-project

while true; do
    echo "Starting server..."
    bun run dev
    echo "Server died, restarting in 2 seconds..."
    sleep 2
done
