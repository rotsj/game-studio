import { defineConfig } from '@playwright/test';
export default defineConfig({
 testDir:'./tests',testMatch:'**/*.spec.ts',fullyParallel:false,workers:1,timeout:30000,
 expect:{timeout:8000},reporter:[['list'],['json',{outputFile:'evidence/browser-results.json'}]],
 // CI deliberately has no artifact upload. Recording a full trace for this
 // 60-room control run costs substantial renderer time without yielding a
 // diagnosable attachment; campaign.spec logs bounded action/wing progress.
 use:{baseURL:'http://127.0.0.1:4327',viewport:{width:440,height:956},hasTouch:true,deviceScaleFactor:2,trace:process.env.CI?'off':'retain-on-failure',screenshot:'only-on-failure'},
 projects:[{name:'chromium',use:{browserName:'chromium',...(process.env.CI?{}:{channel:'chrome'})}},{name:'webkit',use:{browserName:'webkit'}}],
 webServer:{command:'npm run preview -- --port 4327 --strictPort',url:'http://127.0.0.1:4327',reuseExistingServer:!process.env.CI,timeout:30000}
});
