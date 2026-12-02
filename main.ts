import fs from 'node:fs'
const E=process.env,I=E.MAKEFUN_INPUT_DIR||'/input',O=E.MAKEFUN_OUTPUT_DIR||'/output'
const V='#VALUE!',D='#DIV/0!',N='#NUM!',A='#N/A',R='#REF!',fail=(e=V)=>{throw e}
const num=x=>{
 if(typeof x!='string')return +x
 let m=x.match(/^\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*(%?)\s*$/i)
 return m?+m[1]/(m[2]?100:1):fail()
}
const txt=x=>typeof x=='number'?String(+x.toPrecision(15)):typeof x=='boolean'?String(x).toUpperCase():x??''
const bool=x=>typeof x!='string'?!!x:/^true$/i.test(x)?true:/^false$/i.test(x)?false:fail()
const fin=x=>Number.isFinite(x)?x:fail(N)
const rank=x=>typeof x=='number'?0:typeof x=='string'?1:2
function cmp(a,b){
 let blank=x=>[0,'',false][rank(x)]
 a??=blank(b);b??=blank(a)
 let d=rank(a)-rank(b)
 if(d)return Math.sign(d)
 if(typeof a=='string'){a=a.toLowerCase();b=b.toLowerCase()}
 return +(a>b)-(a<b)
}
const ops=['= <> < > <= >=','&','+ -','* /','^','%'].map(s=>s.split(' '))
function bin(o,l,r){
 if(o=='&')return txt(l())+txt(r())
 if(ops[0].includes(o)){
 let c=cmp(l(),r());return [c==0,c!=0,c<0,c>0,c<=0,c>=0][ops[0].indexOf(o)]
 }
 let x=num(l()),y=num(r())
 if(o=='/'&&!y||o=='^'&&!x&&y<0)fail(D)
 return fin(o=='+'?x+y:o=='-'?x-y:o=='*'?x*y:o=='/'?x/y:!x&&!y?NaN:x**y)
}
const key=s=>32*+s.slice(1)+s.charCodeAt(0)-65
function solve(input){
 let vals=new Map,forms=new Map,edges=new Map,errors=new Map,names=new Map
 function get(k){
 if(errors.has(k))fail(errors.get(k))
 if(!vals.has(k)&&forms.has(k))try{vals.set(k,forms.get(k)())}catch(e){errors.set(k,e);throw e}
 return vals.get(k)??null
 }
 for(let line of input.replace(/\n$/, '').split('\n')){
 let [s,v]=line.split('\t'),k=key(s)
 if(v?.[0]!='='){vals.set(k,v?.[0]=="'"?v.slice(1):v=='TRUE'?true:v=='FALSE'?false:/^-?\d+(\.\d+)?$/.test(v)?+v:v??'');continue}
 let t=v.slice(1).match(/"(?:[^"]|"")*"|\$?[a-z_][a-z_\d.$]*|\d+(?:\.\d+)?|<>|<=|>=|\S/gi),i=0,deps=[]
 function expr(p=0){
 let a=t[i++],f
 if(a=='('){f=expr();i++}
 else if(a=='+'||a=='-'){let g=expr(7);f=()=>a=='+'?g():-num(g())}
 else if(t[i]=='('){i++;let args=[]
 if(t[i]!=')')for(;;){args.push(expr());if(t[i]!=',')break;i++}
 i++;f=()=>call(a.toUpperCase(),args,get)
 }else if(/^\$?[a-z]\$?\d+$/i.test(a)){
 let addr=x=>key(x.replaceAll('$','').toUpperCase()),b=addr(a),c=b
 let range=t[i]==':'
 if(range){i++;c=addr(t[i++])}
 let cells=[],w=Math.abs((b%32)-(c%32))+1
 for(let y=Math.min(b>>5,c>>5);y<=Math.max(b>>5,c>>5);y++)
 for(let x=0;x<w;x++)cells.push(y*32+Math.min(b%32,c%32)+x)
 deps.push(...cells);f=()=>range?fail():get(b);f.cells=cells;f.w=w
 }else f=()=>a[0]=='"'?a.slice(1,-1).replaceAll('""','"'):/^\d/.test(a)?+a:/^(true|false)$/i.test(a)?bool(a):fail('#NAME?')
 for(;;){let o=t[i],j=ops.findIndex(g=>g.includes(o))+1
 if(!j||j<p)return f
 i++;let l=f
 if(o=='%')f=()=>num(l())/100
 else{let r=expr(j+1);f=()=>bin(o,l,r)}
 }
 }
 forms.set(k,expr());edges.set(k,deps);names.set(k,s)
 }
 for(let k of forms.keys()){
 let seen=new Set
 function cycle(j){if(!edges.has(j)||seen.has(j))return false
 seen.add(j);return edges.get(j).some(x=>x==k||cycle(x))}
 if(cycle(k))errors.set(k,'#CIRC!')
 }
 let out=''
 for(let [k,s] of names){let v
 try{let x=get(k);v=typeof x=='string'?JSON.stringify(x):typeof x=='boolean'?txt(x):String(x??0)}catch(e){v=e}
 out+=s+'\t'+v+'\n'}
 return out
}
function call(f,a,get){
 let n=a.length,v=i=>a[i](),int=i=>Math.trunc(num(v(i))),arity=(l,h=l)=>{if(n<l||n>h)fail()}
 if(['SUM','AVERAGE','MIN','MAX','COUNT','CONCAT'].includes(f)){
 let s=0,c=0,m,t=''
 for(let g of a)for(let k of g.cells||[null]){
 try{let x=k==null?g():get(k)
 if(f=='CONCAT'){t+=txt(x);continue}
 if(k!=null&&typeof x!='number'||f=='COUNT'&&x==null)continue
 x=num(x);s+=x;m=c?(f=='MIN'?Math.min:Math.max)(m,x):x;c++
 }catch(e){if(f!='COUNT')throw e}
 }
 return f=='CONCAT'?t:f=='COUNT'?c:f=='AVERAGE'?c?fin(s/c):fail(D):f=='SUM'?fin(s):m??0
 }
 if(f=='IF'){arity(2,3);return bool(v(0))?v(1):n==3?v(2):false}
 if(['INDEX','VLOOKUP','MATCH'].includes(f)){
 let idx=f=='INDEX',vl=f=='VLOOKUP'
 arity(vl?3:2,vl?4:3)
 let x=idx?0:v(0)
 if(x==null)fail(A)
 let g=a[idx?0:1],q=g.cells||fail(),w=g.w,h=q.length/w
 if(idx){let r=int(1),c=n==3?int(2):1
 if(n==2&&h==1){c=r;r=1}
 if(r<1||c<1)fail()
 if(r>h||c>w)fail(R)
 return get(q[(r-1)*w+c-1])
 }
 let c=vl?int(2):1,d=vl?n==4?+bool(v(3)):1:n==3?Math.sign(int(2)):1
 if(c<1)fail()
 if(c>w)fail(R)
 if(!vl&&w>1&&h>1)fail(A)
 let hit=-1
 for(let i=0;i<q.length;i+=vl?w:1){let z
 try{z=get(q[i])}catch{continue}
 if(typeof z!=typeof x)continue
 let b=cmp(z,x)
 if(d*b>0)break
 if(d||!b){hit=i;if(!d)break}
 }
 if(hit<0)fail(A)
 return vl?get(q[hit+c-1]):hit+1
 }
 if(['LEFT','RIGHT','LEN'].includes(f)){
 arity(1,f=='LEN'?1:2);let s=txt(v(0)),k=n==2?int(1):1
 if(k<0)fail()
 return f=='LEN'?s.length:f=='LEFT'?s.slice(0,k):s.slice(Math.max(0,s.length-k))
 }
 let days=86400000,valid=x=>x>=61&&x<=2958465?x:fail(N)
 if(f=='DATE'){arity(3);let y=int(0),m=int(1),d=int(2)
 if(y<1900||y>9999)fail(N)
 return valid(Date.UTC(y,m-1,d)/days+25569)}
 if(['YEAR','MONTH','DAY'].includes(f)){arity(1);let d=new Date((valid(Math.floor(num(v(0))))-25569)*days)
 return f=='YEAR'?d.getUTCFullYear():f=='MONTH'?d.getUTCMonth()+1:d.getUTCDate()}
 fail('#NAME?')
}
for(let id of fs.readdirSync(I).sort()){
 let out=solve(fs.readFileSync(I+'/'+id+'/workbook.txt','utf8')),dir=O+'/'+id
 fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(dir+'/values.txt',out)
}
