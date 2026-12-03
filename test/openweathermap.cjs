const fs=require('fs'),vm=require('vm'),assert=require('assert');
const path=require('path');
const source=fs.readFileSync(path.join(__dirname,'../metrics/_LowPowerLab/openWeatherMap.js'),'utf8');
const cases=[
 ['missing configuration',{noConfig:true}],
 ['network failure',{err:new Error('secret URL must not appear')}],
 ['timeout',{err:Object.assign(new Error('private'),{code:'ETIMEDOUT'})}],
 ['missing response',{}],
 ['HTTP 401',{status:401,body:'{"message":"private"}'}],
 ['HTTP 500',{status:500,body:'oops'}],
 ['bad JSON',{status:200,body:'<html>error</html>'}],
 ['null JSON',{status:200,body:'null'}],
 ['missing measurements',{status:200,body:'{}'}],
 ['invalid types',{status:200,body:'{"main":{"temp":"72","humidity":40,"pressure":1013}}'}],
 ['database failure',{dbError:new Error('private')}],
 ['missing node',{missing:true}],
 ['valid weather',{status:200,body:'{"main":{"temp":72,"humidity":40,"pressure":1013}}',success:true}]
];
for(const [label,o] of cases){
 let logs=[],messages=[],requests=0;
 const ctx={exports:{},console:{log:m=>logs.push(m)},io:{sockets:{emit:(event,m)=>logs.push(m)}},
 db:{findOne:(q,cb)=>cb(o.dbError,o.missing?null:{_id:20})},
 processSerialData:(m,synthetic)=>messages.push([m,synthetic]),
 testRequest:{get:(opts,cb)=>{requests++;assert.equal(opts.timeout,15000);cb(o.err,o.status?{statusCode:o.status}:undefined,o.body)}}};
 ctx.process={env:o.noConfig?{}:{OPENWEATHER_API_KEY:'test-only',OPENWEATHER_CITY_ID:'123'}};
 ctx.require=name=>{assert.equal(name,'request');return ctx.testRequest;};
 ctx.global=ctx;
 vm.runInNewContext(source,ctx);
 assert.doesNotThrow(()=>ctx.exports.events.weatherPoll.scheduledExecute({_id:20}),label);
 assert.equal(messages.length,o.success?1:0,label);
 assert(!logs.join(' ').includes('private')&&!logs.join(' ').includes('https://'),label+' leaked details');
 if(o.success)assert.equal(messages[0][0],'[20] F:72 H:40 P:29.91');
 if(o.dbError||o.missing||o.noConfig)assert.equal(requests,0);
 console.log('PASS',label);
}
