import { defineConfig } from '@playwright/test';
export default defineConfig({
 testDir:'./tests',testMatch:'**/*.spec.ts',fullyParallel:false,workers:1,timeout:30000,
 expect:{timeout:8000},reporter:[['list'],['json',{outputFile:'evidence/browser-results.json'}]],
 // CI uploads no artifacts, so trace capture only adds renderer contention to
 // the long real-control campaigns. Local failures retain their trace.
 use:{baseURL:'http://127.0.0.1:4329',viewport:{width:440,height:956},hasTouch:true,deviceScaleFactor:2,trace:process.env.CI?'off':'retain-on-failure',screenshot:'only-on-failure'},
 projects:[{name:'chromium',use:{browserName:'chromium',...(process.env.CI?{}:{channel:'chrome'})}},{name:'webkit',use:{browserName:'webkit'}}],
 webServer:{command:'npm run preview -- --port 4329 --strictPort',url:'http://127.0.0.1:4329',reuseExistingServer:!process.env.CI,timeout:30000}
});
