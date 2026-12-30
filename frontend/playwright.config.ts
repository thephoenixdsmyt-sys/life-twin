import {defineConfig} from '@playwright/test'
export default defineConfig({
 testDir:'./e2e',workers:1,use:{baseURL:'http://127.0.0.1:5187',launchOptions:{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}},
 webServer:[
  {command:'python -m uvicorn backend.main:app --port 8000',cwd:'..',url:'http://127.0.0.1:8000/docs',reuseExistingServer:process.env.LIFE_TWIN_REUSE_SERVER==='1'},
  {command:'npm run dev -- --host 127.0.0.1 --port 5187 --strictPort',url:'http://127.0.0.1:5187',reuseExistingServer:process.env.LIFE_TWIN_REUSE_SERVER==='1'}
 ]
})

