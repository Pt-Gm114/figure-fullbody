/* Original integration: MIT. Original character / MV artwork: see CREDITS.md. */
const NS='http://www.w3.org/2000/svg';
const W=640,H=736;
const FACES=['neutral','blink','happy','wink','love','shy','surprised','angry','sad','sleepy','sleep','dizzy',
  'dragged','content','thinking','smug','pout','worried','determined','flustered','scared','excited','cry','confused'];
const INDEX=Object.fromEntries(FACES.map((name,i)=>[name,i]));
const num=(v)=>Number.isFinite(v)?v:0;
const round=(v)=>Math.round(v*100)/100;

export async function createKAngelBody(base,{kit,host,loadImage,asset,scheme}) {
  const [faces,legs,dance,mouths]=await Promise.all(['faces.png','legs.png','dance.png','mouths.png'].map(file=>loadImage(asset('assets/'+file))));
  const doc=host.root.ownerDocument;
  const canvas=doc.createElement('canvas');canvas.width=W;canvas.height=H;
  canvas.style.cssText='display:block;width:100%;height:100%';
  const ctx=canvas.getContext('2d');
  if(!ctx)throw new Error('KAngel: Canvas 2D is unavailable.');
  const make=(tag,attrs={})=>{const element=doc.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))element.setAttribute(k,v);return element;};
  const group=make('g');
  const portrait=make('g');
  const foreign=make('foreignObject',{x:20.17,y:8,width:215.66,height:248});foreign.append(canvas);portrait.append(foreign);
  const sparkles=make('g',{'pointer-events':'none',opacity:0});
  const stars=[[46,51,'#9fe8f7'],[222,98,'#f6a8d6'],[35,182,'#e6b8e3'],[204,24,'#d2b6f4']].map(([x,y,color])=>{
    const el=make('path',{d:'M0-5H1.5V-1.5H5V0H1.5V4H0V0H-4V-1.5H0Z',fill:color});sparkles.append(el);return {el,x,y};
  });
  const question=make('path',{d:'M172 23V20H175V17H181V20H184V26H181V29H178V33H175V27H178V24H181V21H175V24Z M175 36H178V39H175Z',fill:'#ba8cd2',opacity:0});
  group.append(portrait,sparkles,question);
  const attrs=new WeakMap();
  const setAttr=(el,key,value)=>{let entry=attrs.get(el);if(!entry){entry={};attrs.set(el,entry);}const s=String(value);if(entry[key]!==s){el.setAttribute(key,s);entry[key]=s;}};
  let selected=scheme==='sparkle'?'sparkle':'classic';
  let motion='system',still=false,lastPixels='';
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;
  let currentName='neutral';
  let gaitRange=0;
  const figure={
    colors:{z:'#c18bdc'},
    extent:[18,5,238,258],
    hits:[[130,49,30],[126,113,30],[117,160,29],[112,210,13],[145,217,13]],
    anchors:{gaze:[131,50],tear:[144,59],tears:[[118,58],[143,59]],z:[172,18],hearts:[93,163,26],bubble:[128,1],head:[131,2]},
    gestures:['nod','shake','wave','bow','bless'],
    groupTilt(mode,tilt,lean){return ['drag','air','spin'].includes(mode)?num(tilt)+num(lean):(num(tilt)+num(lean))*.3;},
    setScheme(id){selected=id==='sparkle'?'sparkle':'classic';},
    draw(petG,face,frame){
      if(group.parentNode!==petG)petG.append(group);
      const t=num(frame.t),mode=frame.mode;
      let name=frame.face;
      if(['run','listening','waking'].includes(name))name='neutral';
      if(['squeeze','bowing'].includes(name))name='blink';
      if(!(name in INDEX))name='neutral';
      const blink=Math.max(num(frame.blink),num(frame.eyeClose));
      if(blink>.53&&!['happy','sleep','cry','dragged','flustered','dizzy','love'].includes(name))name='blink';
      const talk=num(frame.talk);
      const mouth=talk>.23&&!['sleep','blink','cry','dizzy'].includes(name)?talk>.62?1:0:-1;
      const amount=motion==='low'||(motion==='system'&&reduced)||still?0:motion==='high'?1:.65;
      const walking=mode==='walk'||mode==='run',running=mode==='run';
      const gesture=frame.gesture;
      const isDance=mode==='dance'||gesture?.kind==='bless';
      const sequence=[0,1,2,3,4,5,6,7,8,9,10];
      const danceFrame=isDance?sequence[Math.floor(t*(amount?8:2))%sequence.length]:-1;
      // Limited to 30 fps while walking; still frames only redraw when their face changes.
      const gait=walking?Math.sin(Math.floor(t*30)/30*(running?12:8)):0;
      const gaitAngle=gait*(running?5:3);
      const pixels=isDance?'dance:'+danceFrame:`${name}:${mouth}:${walking?round(gaitAngle):0}`;
      if(pixels!==lastPixels){
        ctx.clearRect(0,0,W,H);
        if(isDance){ctx.drawImage(dance,danceFrame%4*W,Math.floor(danceFrame/4)*H,W,H,0,0,W,H);}
        else{
          for(let index=0;index<2;index++){
            ctx.save();
            const hx=index?350:285,hy=408;
            if(walking){
              const angle=gaitAngle*(index?-1:1)*Math.PI/180;
              ctx.translate(hx,hy);ctx.rotate(angle);ctx.scale(1,1-Math.max(0,gait*(index?1:-1))*.025);ctx.translate(-hx,-hy);
            }
            ctx.drawImage(legs,index*W,0,W,H,0,0,W,H);ctx.restore();
          }
          const index=INDEX[name];ctx.drawImage(faces,index%6*W,Math.floor(index/6)*H,W,H,0,0,W,H);
          if(mouth>=0)ctx.drawImage(mouths,mouth*42,0,42,38,307,145,42,38);
        }
        lastPixels=pixels;currentName=name;gaitRange=gaitAngle;
        canvas.dataset.expression=name;canvas.dataset.mouth=String(mouth);
        canvas.dataset.animation=isDance?'dance':walking?'walk':'stand';
        canvas.dataset.frame=String(danceFrame);canvas.dataset.gait=String(round(gaitRange));
      }
      let x=0,y=amount*Math.sin(t*1.9)*.25,angle=amount*Math.sin(t*1.25)*.22,sy=1;
      if(walking){y-=Math.abs(gait)*.8;angle+=gait*.3;}
      if(gesture){
        const k=Math.max(0,Math.min(1,num(gesture.k))),envelope=Math.sin(Math.PI*k);
        if(gesture.kind==='nod'){y+=1.2*Math.sin(k*Math.PI*4);sy-=.012*envelope;}
        if(gesture.kind==='shake')x+=1.7*Math.sin(k*Math.PI*6)*envelope;
        if(gesture.kind==='wave')angle+=1.8*Math.sin(k*Math.PI*6)*envelope;
        if(gesture.kind==='bow'){sy-=.06*envelope;angle+=3*envelope;}
        if(gesture.kind==='bless')y-=2.5*envelope;
      }
      if(mode==='sleep')angle+=2;
      if(mode==='sit'||mode==='sleep')sy-=num(frame.sit)*.025;
      setAttr(portrait,'transform',`translate(${round(x)} ${round(y)}) translate(128 256) rotate(${round(angle)}) scale(1 ${round(sy)}) translate(-128 -256)`);
      const bright=selected==='sparkle'||['love','excited','happy'].includes(frame.face)||isDance;
      setAttr(sparkles,'opacity',bright?1:0);
      if(bright)stars.forEach(({el,x:sx,y:sy0},i)=>setAttr(el,'transform',`translate(${sx} ${round(sy0+(amount?Math.sin(t*2+i)*1.5:0))}) scale(${round(amount ? .8+Math.sin(t*3+i)*.15 : .8)})`));
      setAttr(question,'opacity',frame.face==='confused'?1:0);
    },
    dispose(){group.remove();canvas.width=canvas.height=0;},
  };
  const body=kit.createBody(host,{figure,css:'.kit .p-heart{stroke:#ef9ccd}.kit .tearf{fill:#a2e4f2}.kit .shadow{opacity:0!important}',words:{bless:{motion:{seconds:2.2,face:'love',sound:'sparkle'}}}});
  const set=body.set.bind(body);
  body.set=state=>{if(typeof state.motion==='string')motion=state.motion;if(typeof state.still==='boolean')still=state.still;set(state);};
  return body;
}
