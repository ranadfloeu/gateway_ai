/**
 * PM2 Ecosystem Configuration
 * 
 * للتشغيل في وضع التطوير:
 *   pm2 start ecosystem.config.js
 * 
 * للتشغيل في وضع الإنتاج:
 *   pm2 start ecosystem.config.js --env production
 * 
 * متغيرات البيئة المطلوبة:
 *   - DATABASE_URL
 *   - DIRECT_URL
 *   - JWT_SECRET
 */

module.exports = {
  apps: [
    // تطوير - Development
    {
      name: 'ai-gateway-dev',
      script: 'bun',
      args: 'run dev',
      cwd: './',
      interpreter: 'none',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'development',
      },
      env_production: {
        NODE_ENV: 'production',
        script: 'bun',
        args: 'run start',
      },
      error_file: './logs/pm2-error.log',
      out_file: './logs/pm2-out.log',
      log_file: './logs/pm2-combined.log',
      time: true,
      kill_timeout: 5000,
      wait_ready: true,
      listen_timeout: 10000
    },
    // إنتاج - Production
    {
      name: 'ai-gateway-prod',
      script: 'bun',
      args: 'run start',
      cwd: './',
      interpreter: 'none',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '2G',
      env_production: {
        NODE_ENV: 'production',
      },
      error_file: './logs/pm2-error.log',
      out_file: './logs/pm2-out.log',
      log_file: './logs/pm2-combined.log',
      time: true,
      kill_timeout: 5000,
      wait_ready: true,
      listen_timeout: 30000,
      // إعادة التشغيل عند الانهاء
      restart_delay: 1000,
      max_restarts: 10,
      min_uptime: '10s',
    }
  ]
};
