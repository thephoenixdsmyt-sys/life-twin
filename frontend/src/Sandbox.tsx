import {useEffect,useRef,useState} from 'react'
const starter={Python:'def add(a, b):\n    return a + b\n\nprint(add(2, 3))',Java:'public class Main {\n  public static void main(String[] args) {\n    System.out.println(2 + 3);\n  }\n}',SQL:'SELECT students.name, scores.points\nFROM students JOIN scores ON students.id = scores.student_id\nWHERE scores.subject = \'Math\';',JavaScript:'function add(a,b) { return a+b }\nadd(2,3)'}
export default function Sandbox({subject}:{subject:string}){
 const [language,set]=useState<keyof typeof starter>(/sql/i.test(subject)?'SQL':/python/i.test(subject)?'Python':/\bjava\b/i.test(subject)?'Java':'JavaScript')
 const [output,show]=useState(''),worker=useRef<Worker|null>(null)
 const key='life-twin-code-'+language
 useEffect(()=>()=>{worker.current?.terminate();worker.current=null},[language])
 function run(){
  worker.current?.terminate()
  const w=new Worker(new URL('./practice.worker.ts',import.meta.url),{type:'module'})
  worker.current=w
  show('Running…')
  function finish(result:string){w.terminate();if(worker.current===w){worker.current=null;show(result)}}
  w.onmessage=e=>finish(e.data)
  w.onerror=()=>finish('Unable to load the practice engine.')
  setTimeout(()=>finish('Time limit reached.'),6000)
  w.postMessage({language,source:localStorage.getItem(key)??starter[language]})
 }
 return <details><summary>Code playground · SQL, Python, Java and JavaScript</summary>
 <label>Language<select value={language} onChange={e=>{set(e.target.value as keyof typeof starter);show('')}}><option>Python</option><option>Java</option><option>SQL</option><option>JavaScript</option></select></label>
 <p>{language==='SQL'?'Each run resets students(id, name) and scores(student_id, subject, points). Try SELECT * FROM students; SELECT * FROM scores;':language==='Java'?'Basic Java translated to JavaScript. Use Main.main and System.out.println. JVM libraries and integer division semantics may differ.':language==='Python'?'Python 3 subset via Skulpt. Use print for output.':'Finish with an expression to see its value. Browser APIs are unavailable.'}</p>
 <label>Practice code<textarea key={language} rows={7} defaultValue={localStorage.getItem(key)??starter[language]} onChange={e=>localStorage.setItem(key,e.target.value)}/></label><button type="button" onClick={run}>Run code</button><pre role="status" style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{output}</pre></details>
}
