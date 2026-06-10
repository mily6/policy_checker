import { defineConfig, devices } from '@playwright/test'

const e2eDatabaseUrl = 'sqlite:////tmp/opencode/policy-checker-e2e.sqlite3'

export default defineConfig({
  expect: {
    timeout: 10_000,
  },
  fullyParallel: false,
  reporter: [['list']],
  testDir: './e2e',
  timeout: 60_000,
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
  },
  webServer: [
    {
      command:
        '../backend/venv/bin/python ../backend/manage.py migrate --noinput && ' +
        '../backend/venv/bin/python ../backend/manage.py flush --noinput && ' +
        '../backend/venv/bin/python ../backend/manage.py seed_demo && ' +
        '../backend/venv/bin/python ../backend/manage.py runserver 127.0.0.1:8000 --noreload',
      env: {
        CORS_ALLOWED_ORIGINS: 'http://localhost:5173',
        CSRF_TRUSTED_ORIGINS: 'http://localhost:5173',
        DATABASE_URL: e2eDatabaseUrl,
        DJANGO_ALLOWED_HOSTS: 'localhost,127.0.0.1',
        DJANGO_DEBUG: 'true',
      },
      reuseExistingServer: false,
      timeout: 120_000,
      url: 'http://127.0.0.1:8000/api/health/',
    },
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 5173',
      reuseExistingServer: false,
      timeout: 120_000,
      url: 'http://127.0.0.1:5173',
    },
  ],
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
})
