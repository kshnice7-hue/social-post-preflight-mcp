#!/usr/bin/env node
'use strict';
const fs = require('fs');
const lib = require('../src/lib');
const TOOLS = lib.TOOLS.map(({name,description,inputSchema})=>({name,description,inputSchema}));
async function callTool(name, args){ const t=lib.TOOLS.find(x=>x.name===name); if(!t) throw new Error('Unknown tool: '+name); return t.handler(args||{}); }
function serve(){
  let buf=''; process.stdin.setEncoding('utf8');
  process.stdin.on('data', async chunk=>{ buf+=chunk; let idx;
    while((idx=buf.indexOf('\n'))>=0){ const line=buf.slice(0,idx).trim(); buf=buf.slice(idx+1); if(!line) continue;
      let msg; try{msg=JSON.parse(line);}catch{continue;}
      const reply=o=>process.stdout.write(JSON.stringify(o)+'\n');
      try{
        if(msg.method==='initialize') reply({jsonrpc:'2.0',id:msg.id,result:{protocolVersion:(msg.params&&msg.params.protocolVersion)||'2024-11-05',capabilities:{tools:{}},serverInfo:{name:'social-post-preflight',version:'0.1.0'},instructions:'Audit social post drafts with audit_post before posting, analyze your own metrics with analyze_performance, and triage pasted comments with triage_comments. No scraping, no platform API keys.'}});
        else if(msg.method==='tools/list') reply({jsonrpc:'2.0',id:msg.id,result:{tools:TOOLS}});
        else if(msg.method==='tools/call'){ const r=await callTool(msg.params.name,msg.params.arguments); reply({jsonrpc:'2.0',id:msg.id,result:{content:[{type:'text',text:JSON.stringify(r,null,2)}]}}); }
        else if(msg.method==='ping') reply({jsonrpc:'2.0',id:msg.id,result:{}});
        else if(msg.id!==undefined && !String(msg.method).startsWith('notifications/')) reply({jsonrpc:'2.0',id:msg.id,error:{code:-32601,message:'Method not found: '+msg.method}});
      }catch(e){ if(msg.id!==undefined) reply({jsonrpc:'2.0',id:msg.id,result:{content:[{type:'text',text:'Error: '+e.message}],isError:true}}); }
    }});
}
function cli(argv){
  const [cmd,target]=argv;
  if(cmd==='audit'&&target){ const text=fs.readFileSync(target,'utf8'); const platform=argv.includes('--platform')?argv[argv.indexOf('--platform')+1]:'instagram';
    const r=lib.auditPost({platform,text}); console.log(JSON.stringify(r,null,2)); process.exit(r.score>=70?0:1); }
  if(cmd==='--help'||cmd==='-h'){ console.log('social-post-preflight — audit social post drafts before posting\n\nUsage:\n  social-post-preflight                       Start MCP server (stdio)\n  social-post-preflight audit <file> [--platform instagram|tiktok|x|threads|linkedin|youtube|facebook]'); return; }
  serve();
}
if(require.main===module) cli(process.argv.slice(2));
module.exports={TOOLS,callTool};
