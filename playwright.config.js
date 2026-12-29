import {defineConfig} from '@playwright/test'

export default defineConfig({
  testDir:'./e2e',outputDir:'.superpowers/e2e',workers:1,
  use:{baseURL:'http://127.0.0.1:4287',channel:'chrome',reducedMotion:'reduce'},
  globalSetup:'./e2e/server.js'
})
