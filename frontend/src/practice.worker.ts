self.onmessage=async({data:{language,source}})=>{
 try{
  if(language==='SQL'){
   const {default:init}=await import('sql.js')
   const {default:url}=await import('sql.js/dist/sql-wasm.wasm?url')
   const SQL=await init({locateFile:()=>url})
   const db=new SQL.Database()
   db.run("CREATE TABLE students(id INTEGER PRIMARY KEY,name TEXT); INSERT INTO students VALUES(1,'Ada'),(2,'Ravi'),(3,'Mei'); CREATE TABLE scores(student_id INTEGER,subject TEXT,points INTEGER); INSERT INTO scores VALUES(1,'Math',90),(2,'Math',75),(1,'Art',80);")
   const result=db.exec(source).map(table=>[table.columns,...table.values.slice(0,100)].map(row=>row.map(x=>x??'NULL').join(' | ')).join('\n')).join('\n\n')
   postMessage(result.slice(0,5000)||'Executed. No rows returned.')
   db.close()
  }else{
   const {newVariant,newQuickJSWASMModuleFromVariant,RELEASE_SYNC}=await import('quickjs-emscripten')
   const {default:wasmLocation}=await import('@jitl/quickjs-wasmfile-release-sync/wasm?url')
   const engine=await newQuickJSWASMModuleFromVariant(newVariant(RELEASE_SYNC,{wasmLocation}))
   let program=source
   if(language==='Python'){
    const {default:python}=await import('skulpt/dist/skulpt.min.js?raw')
    const {default:stdlib}=await import('skulpt/dist/skulpt-stdlib.js?raw')
    program='var self=globalThis,window=self;\n'+python+'\n'+stdlib+'\n'+
      'var out=[];Sk.configure({output:t=>out.push(t),read:p=>Sk.builtinFiles.files[p],__future__:Sk.python3});'+
      'try{Sk.importMainWithBody("main",false,'+JSON.stringify(source)+',false)}catch(e){out.push(String(e))} out.join("")'
   }
   if(language==='Java'){
    const {default:compiler}=await import('java2js/java2js_worker.js?raw')
    program='var listener,translated;var self={addEventListener:(k,v)=>listener=v,postMessage:v=>translated=v};\n'+compiler+
     '\nlistener({data:'+JSON.stringify(source)+'});var out=[],jdk={},System={out:{println:x=>out.push(String(x)+"\\n"),print:x=>out.push(String(x))}};eval(translated);jdk.main([]);out.join("")'
   }
   const deadline=Date.now()+3000
   const value=engine.evalCode(program,{memoryLimitBytes:67108864,shouldInterrupt:()=>Date.now()>deadline})
   postMessage(typeof value==='string'?value.slice(0,5000):String(JSON.stringify(value)??'Finish with an expression to display its value.').slice(0,5000))
  }
 }catch(error){postMessage((error as Error)?.message||String(error))}
}
export {}
