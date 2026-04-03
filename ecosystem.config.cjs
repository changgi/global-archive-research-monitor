/**
 * PM2 Ecosystem Configuration
 *
 * Windows/Linux 호환 프로세스 관리 설정.
 * 실행: pm2 start ecosystem.config.cjs
 */

module.exports = {
  apps: [
    {
      name: 'records-ai-api',
      script: 'node',
      args: '--import tsx src/index.ts',
      cwd: __dirname,
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'development',
        PORT: 3200,
        HOST: '0.0.0.0',
        DB_PATH: './data/records.db',
        LOG_LEVEL: 'debug',
        ENABLE_SCHEDULER: 'true',
      },
      env_staging: {
        NODE_ENV: 'staging',
        PORT: 3200,
        HOST: '0.0.0.0',
        DB_PATH: './data/records-staging.db',
        LOG_LEVEL: 'info',
        ENABLE_SCHEDULER: 'true',
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 3200,
        HOST: '0.0.0.0',
        DB_PATH: './data/records.db',
        LOG_LEVEL: 'warn',
        ENABLE_SCHEDULER: 'true',
      },
      // 로그 설정
      error_file: './data/logs/pm2-error.log',
      out_file: './data/logs/pm2-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
      // 재시작 전략
      exp_backoff_restart_delay: 1000,
      max_restarts: 10,
      restart_delay: 3000,
      // Windows CMD 호환
      interpreter: 'none',
      // 종료 시그널
      kill_timeout: 5000,
      listen_timeout: 10000,
      shutdown_with_message: true,
    },
  ],
};
