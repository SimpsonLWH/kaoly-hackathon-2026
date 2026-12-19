import{Bt as e,D as t,Ut as n,Vt as r,_ as i,gt as a,i as o,o as s,ot as c,t as l,v as u,vt as d,wt as f,x as p,zt as m}from"./content-api-RkkV4Toh.js";import{P as h,h as g,n as _,s as v,x as y}from"./index-oHub1fac.js";var b=h(y(),1),x=_(),ee=`#C08A6A`,te=[{id:`bean`,slug:`bean`,name:`Bean`,caption:`Balanced`,hex:ee,defaultName:`Pip`,preset:`direct`},{id:`otter`,slug:`otter`,name:`Otter`,caption:`Friendly`,hex:`#8EA592`,defaultName:`Moss`,preset:`warm`},{id:`bird`,slug:`bird`,name:`Courier bird`,caption:`Brief`,hex:`#8F9FB3`,defaultName:`Dash`,preset:`direct`},{id:`owl`,slug:`owl`,name:`Owl`,caption:`Thorough`,hex:`#A199BD`,defaultName:`Juno`,preset:`formal`},{id:`bear`,slug:`bear`,name:`Bear cub`,caption:`Careful`,hex:`#B9A27A`,defaultName:`Bruno`,preset:`formal`},{id:`fox`,slug:`fox`,name:`Fox`,caption:`Quick`,hex:`#B08F8F`,defaultName:`Rue`,preset:`playful`},{id:`seal`,slug:`seal`,name:`Seal`,caption:`Calm`,hex:`#7FA3A0`,defaultName:`Kai`,preset:`warm`},{id:`robot`,slug:`robot`,name:`Little robot`,caption:`Precise`,hex:`#8C9196`,defaultName:`Bolt`,preset:`direct`}],S=te[0],C={teal:`seal`,indigo:`owl`,amber:`bear`,rose:`fox`,green:`otter`,slate:`bird`};function w(e){let t=te.find(t=>t.id===e?.character);if(t)return t;let n=e?.colour?C[e.colour]:void 0;return te.find(e=>e.id===n)??S}function T(e){return!e?.character&&!e?.colour?ee:w(e).hex}function E(e){return`/mascots/${e}.png`}function ne(e){document.documentElement.style.setProperty(`--agent`,T(e))}var re=new Set([`yes`,`yeah`,`yep`,`yup`,`ok`,`okay`,`sure`,`fine`,`send`,`send it`,`go`,`go ahead`,`do it`,`yes send`,`yes send it`,`yes please`,`yes do it`,`ok send it`,`sure send it`,`please send`,`please do`]),D=new Set([`no`,`nope`,`cancel`,`don't`,`dont`,`don't send`,`do not send`,`no thanks`]);function O(e){let t=e.trim().toLowerCase().replace(/[\u2018\u2019]/g,`'`).replace(/\s+/g,` `).replace(/[.!]$/,``).trim();return t.includes(`?`)?`other`:t===`stop`?`stop`:re.has(t)?`approve`:D.has(t)?`decline`:`other`}var ie={fur:.4,flow:.2,ballSize:.7,spikeSize:1.3,waveLength:.6,spins:2,chin:.45,glow:.7,soft:.5},ae=.45,oe=.3,se=.1,k={height:.92,width:1.15},A=[[.74,.6,.8],[.74,.4,.62],[.94,.36,.5],[.96,.4,.4],[.97,.55,.22],[1,.9,.12]],ce=[.97,.5,.13],le=[1,.86,.25],j=[{x:0,depth:.03,radius:.05,color:ce},{x:-.25,depth:.03,radius:.035,color:le},{x:.25,depth:.03,radius:.035,color:le},{x:0,depth:.11,radius:.085,color:ce},{x:-.62,depth:.21,radius:.12,color:[.64,.55,.84]},{x:.77,depth:.22,radius:.11,color:[.72,.64,.88]},{x:.3,depth:.25,radius:.085,color:[.8,.76,.42]},{x:-.53,depth:.33,radius:.13,color:[.5,.62,.86]},{x:.3,depth:.35,radius:.12,color:[.56,.82,.62]},{x:0,depth:.47,radius:.16,color:[.5,.82,.86]}],ue=.34,M={centre:{x:0,y:0},radius:.125,spikeGap:.045,spikeHeight:.2,pace:.78,ease:7,landing:6,spinPace:.6,spinLanding:5,wobbleHz:2.3,wobbleDamping:.17,wobblePush:.55,stirPush:.07,waveKnock:2.2,wavePace:[.8,1.5],waveGap:.2,eyeReach:.64,eyeRise:.2},de=.11,fe={shut:30,open:12},pe={x:.108,y:.048},me=.035,he=.06,ge={x:.03,y:.022},_e={swing:24,slide:.2,wander:.1},ve={hz:3.1,damping:.3,kick:9},N=.5,ye=.35,be=1.15,xe=.022,Se=.5,P=.6,F=.155,I=[`calm`,`warm`,`curious`,`unsure`,`delighted`,`startled`,`angry`,`deflated`,`docile`,`disdainful`,`neutral`];function Ce(e,t){let[n,r,i]=e,a=.299*n+.587*r+.114*i,o=.596*n-.274*r-.322*i,s=.211*n-.523*r+.312*i,c=t*Math.PI/180,l=Math.cos(c)*o-Math.sin(c)*s,u=Math.sin(c)*o+Math.cos(c)*s,d=e=>Math.min(1,Math.max(0,e));return[d(a+.956*l+.621*u),d(a-.272*l-.647*u),d(a-1.106*l+1.703*u)]}var we=[0,0,0,0,1,1,1,2,2,2],L=[0,.12,.12,-.04,0,.1,-.08,.06,-.06,0];function R(e,t,n){let r=[e,t,n];return we.flatMap((e,t)=>r[e].map(e=>Math.min(1,Math.max(0,e+L[t]))))}var z={eyeWide:1,eyeTall:1,eyeTilt:0,eyeSize:1,uneven:0,lidTop:2,lidTopLean:0,lidBottom:2,lidBottomLean:0,glow:1,gazeX:0,gazeY:0},B={headWide:1,headTall:1,shoulders:1,chin:0,sag:0,lift:0,nod:0,roll:0,lean:0,sprout:0,sproutAt:0,sproutSpread:.3,sproutTall:.08,sproutFat:.02,sproutBud:0,sproutBeat:4,sproutDroop:0,sproutCount:7,sproutUp:0,sproutJolt:0,fur:.5,furPace:.6,furLength:.6,furUp:0,furRag:1,furFine:1,furOften:.8,flowX:.5,flowY:.5,swirl:.2,flowPace:1,hue:0,hueTake:1,bounce:0,dart:0,tremble:0,pop:0},V={calm:{...z,...B,ramp:[.2,.3,.78,.22,.42,.9,.26,.55,.96,.36,.68,.98,.5,.8,.99,.68,.9,1],body:R([.55,.8,.98],[.36,.56,.94],[.34,.4,.86]),fur:.5,furPace:.6,furLength:.6},warm:{...z,...B,ramp:A.flat(),body:j.flatMap(e=>[...e.color]),eyeWide:1.18,eyeTilt:-19,eyeSize:1.12,lidBottom:.3,lidBottomLean:.2,headWide:1.05,headTall:.98,chin:.25,shoulders:1.02,sag:.012,nod:.04,roll:.06,lean:.02,pop:-.5,fur:.4,furPace:.4,furRag:.6,furFine:1.1,furOften:.5,furLength:.9,flowX:.2,flowY:.7,swirl:.3},curious:{...z,...B,ramp:[.72,.55,.96,.55,.55,.98,.4,.7,.98,.34,.86,.9,.46,.92,.7,.76,.96,.45],body:R([.6,.94,.58],[.4,.78,.94],[.62,.56,.96]),eyeWide:1.05,eyeTall:1.14,eyeTilt:-13,eyeSize:1.1,uneven:.32,headTall:1.04,shoulders:.97,sag:-.008,lift:.01,nod:.03,roll:.24,lean:.04,pop:.5,fur:.9,furPace:1.1,furFine:.9,furOften:.7,furLength:.35,flowX:1.6,flowY:.3,swirl:.3},unsure:{...z,...B,ramp:[.74,.73,.8,.69,.66,.82,.66,.7,.78,.68,.77,.71,.74,.81,.64,.82,.83,.6],body:R([.76,.8,.64],[.68,.7,.8],[.64,.66,.84]),eyeTall:.96,eyeTilt:-21,uneven:.12,lidTop:.7,lidTopLean:-.3,headWide:.98,headTall:.98,chin:.1,shoulders:.94,sag:.02,lift:-.01,nod:.03,roll:-.09,lean:-.02,dart:1,pop:-.3,fur:.8,furPace:.9,furRag:3,furFine:.9,furOften:.9,furLength:.22,flowX:-.6,flowY:.2,swirl:.9},delighted:{...z,...B,ramp:[1,.56,.76,1,.45,.6,1,.5,.4,1,.66,.25,1,.83,.2,1,.95,.36],body:R([1,.86,.26],[1,.58,.36],[1,.48,.66]),eyeWide:1.25,eyeTall:1.1,eyeTilt:-25,eyeSize:1.28,lidBottom:.05,lidBottomLean:.3,headWide:1.1,headTall:1.02,chin:.4,shoulders:1.04,sag:-.03,lift:.02,nod:-.04,lean:.05,bounce:1,pop:1,fur:1.2,furPace:1.4,furRag:1.2,furFine:1.1,furOften:1,furLength:.7,furUp:1,flowX:.8,flowY:1.4,swirl:1.2},startled:{...z,...B,ramp:[.96,.98,1,.8,.93,1,.7,.9,.98,.8,.95,.86,.95,.97,.7,1,.95,.56],body:R([.96,.96,.7],[.76,.92,.96],[.86,.9,1]),eyeWide:1.08,eyeTall:1.24,eyeTilt:-25,eyeSize:1.5,headWide:.93,headTall:1.15,shoulders:.9,sag:-.05,lift:.03,nod:-.06,lean:-.03,sprout:1,sproutSpread:.2,sproutTall:.07,sproutFat:.024,sproutBeat:26,pop:1.6,sproutJolt:1,fur:1.7,furPace:2.6,furRag:2.6,furFine:.8,furOften:1,furLength:.3,furUp:1,flowX:0,flowY:3,swirl:.2},angry:{...z,...B,ramp:[1,.8,.26,1,.5,.15,.98,.28,.12,.9,.14,.14,.79,.08,.2,.62,.05,.22],body:R([.8,.1,.16],[.93,.24,.12],[.6,.06,.24]),eyeWide:1.15,eyeTall:1.05,eyeTilt:-25,eyeSize:1.3,lidTop:.42,lidTopLean:.42,lidBottom:2,headWide:1.14,headTall:.94,chin:.55,shoulders:1.06,sag:-.045,lift:-.02,nod:.1,lean:.05,tremble:.5,pop:-1,sprout:1,sproutSpread:.8,sproutTall:.03,sproutFat:.009,sproutCount:13,sproutBud:0,sproutBeat:9,sproutUp:1,fur:1.8,furPace:2.2,furRag:1.6,furFine:1.5,furOften:1,furLength:.5,furUp:1,flowX:0,flowY:2.4,swirl:.15,hueTake:.38},deflated:{...z,...B,ramp:[.5,.56,.7,.46,.52,.68,.42,.5,.66,.42,.52,.62,.46,.56,.6,.52,.6,.6],body:R([.5,.58,.6],[.44,.5,.64],[.4,.44,.6]),eyeWide:1.1,eyeTall:.8,eyeTilt:5,eyeSize:.95,lidTop:.3,lidTopLean:-.4,gazeY:-.9,headWide:.97,headTall:.94,chin:.5,shoulders:.88,sag:.06,lift:-.045,nod:.2,roll:.1,lean:-.04,sproutCount:3,sprout:1,sproutAt:3.1416,sproutSpread:.34,sproutTall:.008,sproutFat:.012,sproutBud:.016,sproutBeat:1.3,pop:-.8,fur:.25,furPace:.3,furRag:.5,furFine:1.3,furOften:.1,furLength:.8,furUp:-1,flowX:0,flowY:-.5,swirl:0},docile:{...z,...B,ramp:[.3,.68,.52,.36,.74,.54,.45,.8,.56,.56,.86,.6,.68,.9,.66,.8,.95,.74],body:R([.72,.92,.68],[.44,.78,.58],[.34,.66,.56]),eyeTall:.84,eyeSize:.85,gazeY:.45,headWide:.99,headTall:.98,chin:.2,shoulders:.95,sag:.018,lift:-.012,nod:.12,lean:-.03,pop:-.3,fur:.35,furPace:.35,furRag:.4,furFine:1.1,furOften:.4,furLength:1.1,flowX:.15,flowY:.3,swirl:.1},disdainful:{...z,...B,ramp:[.36,.22,.58,.44,.23,.6,.53,.25,.62,.62,.3,.64,.7,.4,.7,.78,.54,.8],body:R([.72,.46,.74],[.5,.26,.62],[.36,.22,.52]),eyeWide:1.2,eyeTilt:-15,eyeSize:1.05,lidTop:.15,gazeY:-.3,headTall:1.02,chin:.1,shoulders:1.03,lift:.012,nod:-.1,lean:-.02,pop:.3,fur:.6,furPace:.35,furRag:.3,furFine:1.2,furOften:.2,furLength:.5,furUp:-1,flowX:0,flowY:-.25,swirl:.05},neutral:{...z,...B,ramp:[.72,.64,.46,.76,.68,.5,.8,.73,.54,.84,.78,.59,.88,.83,.65,.92,.88,.72],body:R([.9,.85,.66],[.82,.75,.56],[.74,.66,.5]),eyeWide:1.19,eyeSize:1.05,fur:.5,furPace:.7,furRag:.8,furOften:.6,furLength:.6,flowX:.4,flowY:.4,swirl:.15,hueTake:1.4}};function Te(e){return{...e,ramp:[...e.ramp],body:[...e.body]}}function Ee(e,t){for(let n of Object.keys(e)){let r=e[n];if(typeof r==`number`)t[n]=r;else{let e=t[n];for(let t=0;t<r.length;t++)e[t]=r[t]}}return t}var H=[`headWide`,`headTall`,`shoulders`,`chin`,`sag`,`lift`,`nod`,`roll`,`lean`,`eyeWide`,`eyeTall`,`eyeTilt`,`eyeSize`,`uneven`,`lidTop`,`lidTopLean`,`lidBottom`,`lidBottomLean`],U=new WeakMap,De=[`ramp`,`body`],W=new Set([`eyeWide`,`eyeTall`,`eyeTilt`,`eyeSize`,`uneven`,`lidTop`,`lidTopLean`,`lidBottom`,`lidBottomLean`,`gazeX`,`gazeY`]),Oe=new WeakMap,G={settle:4.74,eyes:1.5,shapes:1.15,colours:.8,shapeDamping:.7,over:.7,least:.2,most:2};function ke(e,t,n,r,i,a,o){let s=a/o;for(let a=0;a<o;a++)t=(t+r*r*(n-e)*s)/(1+2*i*r*s),e+=t*s;return[e,t]}function Ae(e,t,n,r){if(n<=0)return;let i=G.settle/Math.max(.05,r),a=U.get(e);a||U.set(e,a={});let o=Math.max(1,Math.ceil(n*240));for(let r of Object.keys(t)){let s=t[r],c=e[r];if(typeof s!=`number`||c===void 0||c===s&&!a[r])continue;let l=H.includes(r)&&!W.has(r),u=i*(W.has(r)?G.eyes:l?G.shapes:1),[d,f]=ke(c,a[r]??0,s,u,l?G.shapeDamping:1,n,o);e[r]=d,a[r]=f}}function je(e,t,n,r){if(n<=0)return;Ae(e,t,n,r);let i=G.settle/Math.max(.05,r),a=Math.max(1,Math.ceil(n*240)),o=Oe.get(e);o||Oe.set(e,o={ramp:[],body:[]});for(let r of De){let s=e[r],c=t[r];for(let e=0;e<c.length;e++){let[t,l]=ke(s[e],o[r][e]??0,c[e],i*G.colours,1,n,a);s[e]=t,o[r][e]=l}}}function Me(e,t){Ee(t,e),U.delete(e),Oe.delete(e)}function Ne(e,t){Object.assign(e,t),U.delete(e)}function Pe(e,t,n,r,i=0){for(let a=0;a<e.length;a+=3){let o=a/3,s=i+n*(Math.sin(t*.47+o*1.3)+.6*Math.sin(t*.83+o*2.9)),[c,l,u]=Ce([e[a],e[a+1],e[a+2]],s);r[a]=c,r[a+1]=l,r[a+2]=u}return r}var Fe=[`up-nod`,`hard-nod`,`soft-nod`,`small-beat`,`eye-lead`,`body-lift`,`reverse`,`gap`,`hold`,`take`,`shake`,`tilt`,`look-away`,`glance`,`lean-in`],Ie=[`soft-nod`,`tilt`,`shake`,`glance`];function Le(e,t){return e===`speaking`||e===`listening`&&t!==void 0&&Ie.includes(t)}var Re=[`nod`,`lift`,`roll`,`turn`,`gazeX`,`gazeY`,`wide`,`squint`,`sag`,`lean`,`sway`,`pause`,`push`],ze=new Set([`roll`,`turn`,`gazeX`,`sway`]),Be={nod:`head`,lift:`head`,roll:`head`,turn:`head`,gazeX:`eyes`,gazeY:`eyes`,wide:`eyes`,squint:`eyes`,sag:`body`,lean:`body`,sway:`body`,pause:null,push:null},Ve={nod:.065,lift:.01,roll:.05,turn:.3,gazeX:1,gazeY:1,wide:1,squint:1,sag:.014,lean:.012,sway:.012,pause:1,push:1},K={fps:24,hz:4.5,settle:2.2,fastest:20,sizeHigh:.8,sizeSad:.4,fasterHigh:1,slowerLow:.4,sizeSpread:.12,lengthSpread:.1,wideSize:.2,wideTall:.08,wideLids:.5,squint:.5,squintTall:.12,squintSize:.06,squintAhead:.06,squintHold:2,squintHz:5,squintDamping:1.25,squintBack:3,blinkAfter:6,flowPush:3,pushHz:7,pushBack:1.8,pushFrames:3,gazeMost:[1.2,2],wideMost:[1,1.6],squintMost:[1,1.5],turnMost:[.6,1],rest:1e-4,step:1/240},q={hz:2,damping:.5,nod:.5,lift:.5,sag:.25,roll:.5,turn:.5,sway:.5,colour:.12,swirl:.6,colourMost:[.25,.5],fur:.2,furMost:[.5,1],furLeast:[.25,.5],front:.08,frontMost:[.2,.35],rest:1e-4},J={hz:6,headHz:2.2,headDamping:.6,phraseHz:.9,breath:.5,fur:.14,push:.7,nod:.012,drop:.0015,rise:.004,shoulders:.004,lean:.006,roll:.02,babble:{syllables:4.6,phrases:[2.3,1.4,3.1],breaths:[.6,.55,.8]}},He=2.6,Y=K.settle,Ue={"up-nod":{evokes:`Lift, openness, a bright or asking tone.`,why:`Richard Williams's up accent. Graf 2002 found a small dip then a rise at the start of most sentences (one speaker). The asking tone is an inference.`,when:`The first stress of a sentence. Questions.`,lag:{eyes:0,head:2,body:4},stroke:{at:4,way:-1},beat:8.5,weight:2,rest:1,moves:{gazeY:[{at:0,to:.5},{at:11,to:0}],nod:[{at:0,to:.35,hz:3},{at:4,to:-1},{at:8.5,to:0,hz:He}],lift:[{at:0,to:-.3,hz:3},{at:4,to:1},{at:8.5,to:0,hz:He}],roll:[{at:4,to:.35},{at:8.5,to:0,hz:He}],sag:[{at:4,to:-.4},{at:8.5,to:0,hz:Y}]}},"hard-nod":{evokes:`Force and certainty.`,why:`Williams's hard accent. Kelly: the biggest move of a line lands on its operative word.`,when:`Once a line at most, on the word that matters most. High-arousal lines.`,lag:{eyes:0,head:2,body:3},stroke:{at:4,way:1},beat:8,weight:1.5,rest:1,blink:.5,moves:{gazeY:[{at:0,to:-.5},{at:10,to:0}],nod:[{at:0,to:-.15,hz:3},{at:4,to:1,hz:3.4,damping:.5},{at:9,to:0,hz:3}],lift:[{at:0,to:.15,hz:3},{at:4,to:-.8,hz:3.4,damping:.5},{at:9,to:0,hz:3}],sag:[{at:4,to:.5},{at:9,to:0,hz:Y}]}},"soft-nod":{evokes:`Gentleness, agreement, thought.`,why:`Williams's soft accent. Thomas and Johnston: the same head move played slowly reads as thoughtful.`,when:`Mid-phrase, where the line keeps flowing. Calm, warm and deflated lines.`,lag:{eyes:0,head:3,body:5},stroke:{at:4,way:1},beat:9.15,turns:!0,weight:2,rest:1,moves:{gazeY:[{at:0,to:-.3,hz:3},{at:12,to:0,hz:1.5}],nod:[{at:0,to:-.1,hz:2.5},{at:4,to:.7,hz:3.2},{at:9.1,to:0,hz:2.5}],lift:[{at:0,to:.1,hz:2.5},{at:4,to:-.5,hz:3.2},{at:9.1,to:0,hz:2.5}],roll:[{at:4,to:.4,hz:3.2},{at:9.1,to:0,hz:2.5}],turn:[{at:4,to:.25,hz:3.2},{at:9.1,to:0,hz:2.5}],sag:[{at:4,to:.3,hz:2},{at:9.1,to:0,hz:1.6}]}},"small-beat":{evokes:`Rhythm, keeping time, no emphasis.`,why:`Kelly: lesser stresses get a small head move. Graf 2002: about 40% of accents carry a clear nod.`,when:`The other stressed words in a line.`,lag:{eyes:0,head:1.5,body:3},stroke:{at:0,way:1},beat:3,weight:3,rest:1,moves:{nod:[{at:0,to:.4,hz:5},{at:3,to:0,hz:3.6}],lift:[{at:0,to:-.3,hz:5},{at:3,to:0,hz:3.6}],turn:[{at:0,to:.3,hz:5},{at:3,to:0,hz:3.6}]}},"eye-lead":{evokes:`Thought. It decided before it moved.`,why:`Lasseter 1994: lead with the eyes. The Disney gaze robot.`,when:`The start of a line or a change of thought.`,lag:{eyes:0,head:3,body:5},stroke:{at:0,way:1},beat:4.5,weight:1.5,rest:1,moves:{gazeY:[{at:0,to:-1},{at:9,to:0,hz:3}],gazeX:[{at:0,to:.5},{at:9,to:0,hz:3}],turn:[{at:0,to:.45},{at:4.5,to:0,hz:He}],nod:[{at:0,to:.7},{at:4.5,to:0,hz:He}],lift:[{at:0,to:-.5},{at:4.5,to:0,hz:He}],sag:[{at:0,to:.3},{at:4.5,to:0,hz:Y}]}},"body-lift":{evokes:`A breath in, energy gathering.`,why:`Johnston note 7: the body lifts four frames before the word. Takayama 2011: showing forethought raised readability and appeal.`,when:`Just before the main word of an excited line.`,lag:{body:0,eyes:2,head:4},stroke:{at:0,way:-1},beat:5,weight:1.5,rest:1,moves:{sag:[{at:0,to:-1},{at:9,to:0,hz:Y}],lean:[{at:0,to:1},{at:9,to:0,hz:Y}],gazeY:[{at:0,to:.4},{at:7,to:0}],nod:[{at:0,to:-.6},{at:5,to:0,hz:Y}],lift:[{at:0,to:.8},{at:5,to:0,hz:Y}]}},reverse:{evokes:`A change of mind or attitude.`,why:`Larson and Kelly: the strongest tool for a big emotional turn.`,when:`The turn in a line. Once in a passage.`,lag:{body:0,eyes:1,head:3},stroke:{at:5,way:0},beat:8.5,weight:.7,rest:3,blink:.4,moves:{sway:[{at:0,to:-.5},{at:5,to:1},{at:24,to:0,hz:1}],gazeX:[{at:0,to:-.3},{at:5,to:.6},{at:14,to:0,hz:2}],roll:[{at:0,to:-.5},{at:5,to:1},{at:24,to:0,hz:1}],turn:[{at:0,to:-.4},{at:5,to:.8},{at:24,to:0,hz:1}]}},gap:{evokes:`Suspense, weight on the next word.`,why:`Kelly: a pause just before the climax.`,when:`Right before the single most important word.`,lag:{eyes:5,head:7,body:9},stroke:{at:0,way:-1},beat:4,weight:1,rest:2,moves:{pause:[{at:0,to:1,hz:8},{at:6,to:0,hz:5}],gazeY:[{at:0,to:.3},{at:5,to:0}],nod:[{at:0,to:-.35},{at:4,to:0,hz:Y}],lift:[{at:0,to:.4},{at:4,to:0,hz:Y}],sag:[{at:0,to:-.25},{at:4,to:0,hz:Y}]}},hold:{evokes:`Sincerity. It lets the line land.`,why:`Kelly on pause. Lasseter 1994: a full stop looks dead, so one part keeps drifting.`,when:`After the line that matters most.`,lag:{eyes:0,head:0,body:0},stroke:null,beat:null,weight:.6,rest:3,moves:{pause:[{at:0,to:.85,hz:3},{at:20,to:0,hz:1.5}]}},take:{evokes:`Surprise.`,why:`A. Williams 2020: dip, snap to a wide extreme for two frames, settle.`,when:`A reaction to something unexpected. Rare.`,lag:{eyes:0,head:2,body:4},stroke:{at:4,way:-1},beat:8,weight:.4,rest:3,blink:.6,moves:{gazeY:[{at:0,to:-.5},{at:5,to:.4},{at:10,to:0}],wide:[{at:7,to:1,hz:8},{at:11,to:0,hz:2.5}],nod:[{at:0,to:.8},{at:4,to:-1,hz:8},{at:8,to:0,hz:2}],lift:[{at:0,to:-.7},{at:4,to:1.2,hz:8},{at:8,to:0,hz:2}],sag:[{at:0,to:.6},{at:3,to:-.8,hz:8},{at:7,to:0,hz:Y}]}},shake:{evokes:`No. Also very, or not sure.`,why:`McClave 2000: speakers' head movements carry meaning, with patterns for intensification and for uncertain statements (abstract read). Kendon 2002 on the head shake, not read.`,when:`On the word that refuses or denies. On an intensifier.`,lag:{eyes:0,head:0,body:2},stroke:{at:0,way:0},beat:2.5,weight:.8,rest:2,moves:{turn:[{at:0,to:.7,hz:6},{at:2.5,to:-.7,hz:6},{at:5.5,to:.4,hz:6},{at:8.5,to:0,hz:3}],gazeX:[{at:0,to:-.25,hz:6},{at:2.5,to:.25,hz:6},{at:5.5,to:-.15,hz:6},{at:8.5,to:0,hz:3}],sway:[{at:0,to:-.2,hz:4},{at:2.5,to:.2,hz:4},{at:8.5,to:0,hz:Y}]}},tilt:{evokes:`A question, doubt, or fondness.`,why:`Head tilts are reported to convey interest, uncertainty and questioning (a 2025 review of conversational head gestures, arXiv 2512.03636, snippet read). McClave 2000 links head movement to uncertain statements.`,when:`A question. A line it is not sure of. A fond line.`,lag:{eyes:0,head:1,body:3},stroke:{at:0,way:0},beat:6,weight:1,rest:2,moves:{roll:[{at:0,to:1,hz:3},{at:14,to:0,hz:1.6}],lift:[{at:0,to:.3,hz:3},{at:14,to:0,hz:1.6}],gazeY:[{at:0,to:.2},{at:12,to:0}],sway:[{at:0,to:-.35,hz:2.5},{at:14,to:0,hz:1.4}]}},"look-away":{evokes:`Thinking. Searching for the word.`,why:`Andrist 2013: speakers look away while they think, for about 3.5 seconds, starting before they speak. Lasseter 1994: the eyes lead the head.`,when:`Just before an answer. Mid-line, at a word it has to find.`,lag:{eyes:0,head:3,body:6},stroke:{at:0,way:0},beat:6,weight:.8,rest:3,moves:{gazeX:[{at:0,to:1},{at:16,to:0,hz:3}],gazeY:[{at:0,to:.6},{at:16,to:0,hz:3}],turn:[{at:0,to:.8,hz:2.6},{at:16,to:0,hz:2.2}],nod:[{at:0,to:-.3,hz:2.6},{at:16,to:0,hz:2.2}],roll:[{at:0,to:.3,hz:2.6},{at:16,to:0,hz:2}]}},glance:{evokes:`This one. That one. A place for each thing it names.`,why:`McClave, Kim, Tamer and Mileff 2007: the head takes a new position for each item of a list, in four languages (abstract read). McClave 2000: the head points to what is talked about.`,when:`Each item of a list. Each of two alternatives. A thing on the screen.`,lag:{eyes:0,head:2,body:4},stroke:{at:0,way:0},beat:4.5,weight:1,rest:0,moves:{gazeX:[{at:0,to:.8},{at:9,to:0,hz:3}],turn:[{at:0,to:.7},{at:10,to:0,hz:2.4}],nod:[{at:0,to:.25},{at:4.5,to:0,hz:He}],sway:[{at:0,to:.4,hz:3},{at:10,to:0,hz:1.8}]}},"lean-in":{evokes:`Interest, closeness, this matters.`,why:`Mehrabian's work on immediacy lists a forward lean as a cue of liking and interest (not read). Larson: the body commits before the word.`,when:`The word that matters in a warm or earnest line.`,lag:{head:0,eyes:1,body:2},stroke:{at:0,way:1},beat:6,weight:.8,rest:2,moves:{wide:[{at:0,to:.25,hz:4},{at:15,to:0,hz:1.6}],lean:[{at:0,to:1,hz:4},{at:16,to:0,hz:1.5}],sag:[{at:0,to:-.3,hz:4},{at:16,to:0,hz:1.5}],nod:[{at:0,to:.35,hz:4},{at:16,to:0,hz:1.6}],lift:[{at:0,to:-.2,hz:4},{at:16,to:0,hz:1.6}]}}},We=()=>({value:0,speed:0});function Ge(){let e={};for(let t of Re)e[t]={value:0,speed:0,to:0,hz:K.settle,damping:1,due:[]};let t={};for(let e of Fe)t[e]=0;return{since:0,springs:e,way:{},side:-1,waits:t,trail:{x:0,y:0,vx:0,vy:0},swell:{value:0,speed:0},ripple:null,blink:null,voice:{level:0,amount:0,clock:0,quiet:J.breath,side:-1,quick:We(),head:We(),phrase:We(),tilt:We()}}}function Ke(e,t=Math.random,n=Fe){let r=n.filter(t=>e.waits[t]===0),i=t()*r.reduce((e,t)=>e+Ue[t].weight,0);for(let e of r)if(i-=Ue[e].weight,i<0)return e;return r[r.length-1]}function qe({pleasure:e,arousal:t}){let n=e=>Math.min(1,Math.max(-1,e)),r=Math.max(0,n(t)),i=Math.max(0,-n(t)),a=i*Math.max(0,-n(e));return{size:1+K.sizeHigh*r+K.sizeSad*a,speed:(1+K.fasterHigh*r)/(1+K.slowerLow*i)}}var Je=(e,t=1)=>qe(e).speed*Math.min(4,Math.max(.25,t));function Ye(e,t,n=1){let r=Ue[e];return r.stroke?r.stroke.at/Je(t,n)/K.fps:0}function X(e,t,n=1){return Ue[e].lag.head/K.fps+Ye(e,t,n)}function Xe(e,t,n,r=Math.random,i=1,a=0,o={}){let s=Math.max(0,o.size??1);if(!(i>0)||!(s>0))return!1;let c=Ue[t],l=e=>r?1+e*(2*r()-1):1,u=qe(n).size*s*l(K.sizeSpread),d=l(K.lengthSpread)/Je(n,o.speed),f=a===`preparation`?(c.stroke?.at??0)*d/K.fps:a,p=1;Object.keys(c.moves).some(e=>ze.has(e))&&(p=e.side=o.side??-e.side);let m=1;c.turns&&(m=-(e.way[t]??-1),e.way[t]=m),e.since=0;let h=(e,t)=>e/K.fps+Math.max(0,t*d/K.fps-f),g=c.beat===null?null:h(c.lag.head,c.beat);e.ripple=g===null||!c.stroke?null:{from:h(c.lag.head,c.stroke.at),at:g,up:-c.stroke.way*m,across:c.stroke.way===0?p:0,speed:1/d},e.blink=g!==null&&c.blink&&r&&r()<c.blink?g+K.blinkAfter*d/K.fps:null;for(let t of Re){let n=e.springs[t];if(t===`squint`){let e=c.stroke,t=e?Math.abs(c.moves.nod?.find(t=>t.at===e.at)?.to??0):0;if(!e||g===null||e.way===0||c.moves.wide||t===0){n.due=[{time:0,to:0,hz:K.settle,damping:1}];continue}n.due=[{time:Math.max(0,h(c.lag.head,e.at)-K.squintAhead),to:-e.way*m*t*K.squint*u*Math.sqrt(i),hz:K.squintHz/d,damping:K.squintDamping},{time:h(c.lag.head,(c.beat??0)+K.squintHold),to:0,hz:K.squintBack/d,damping:1}];continue}if(t===`push`){let e=g;n.due=e===null?[{time:0,to:0,hz:K.pushBack,damping:1}]:[{time:e,to:u,hz:K.pushHz,damping:1},{time:e+K.pushFrames*d/K.fps,to:0,hz:K.pushBack,damping:1}];continue}let r=c.moves[t];if(!r){n.due=[{time:0,to:0,hz:K.settle,damping:1}];continue}let a=Be[t],o=a?c.lag[a]:0,s=a===`eyes`?Math.sqrt(i):i,l=Ve[t]*(t===`pause`?1:u*(ze.has(t)?p:m)*s);n.due=r.filter((e,t)=>t===r.length-1||r[t+1].at*d/K.fps>f).map(e=>({time:h(o,e.at),to:e.to*l,hz:Math.min(K.fastest,(e.hz??K.hz)/d),damping:e.damping??1}))}for(let t of Fe)e.waits[t]=Math.max(0,e.waits[t]-1);return e.waits[t]=c.rest,!0}function Ze(e,t,n,r,i,a={},o=Math.random){if(!i||!(i>0))return void Xe(e,n,r,o,1,`preparation`,a);let s=X(n,r,a.speed);if(i>=s)return void t.push({name:n,options:a,wait:i-s});Xe(e,n,r,o,1,Math.min(Ye(n,r,a.speed),s-i),a)}function Qe(e,t,n,r,i=Math.random){for(let a=0;a<t.length;a++){let o=t[a];o.wait-=r,o.wait>0||(t.splice(a--,1),Xe(e,o.name,n,i,1,-o.wait,o.options))}}function $e(e){let t=e.ripple;return t?{wait:t.at-e.since,begun:e.since>=t.from,up:t.up,across:t.across,speed:t.speed}:null}function et(e){e.ripple=null}function tt(e){return e.blink===null||e.since<e.blink?!1:(e.blink=null,!0)}function nt(e,t,n){e.voice.level=t===null?null:Math.min(1,Math.max(0,t)),e.voice.amount=Math.max(0,n)}function rt(e){let{syllables:t,phrases:n,breaths:r}=J.babble,i=e%(n.reduce((e,t)=>e+t,0)+r.reduce((e,t)=>e+t,0)),a=0;for(;i>=n[a]+r[a];)i-=n[a]+r[a++];if(i>=n[a])return 0;let o=.5-.5*Math.cos(2*Math.PI*t*i);return(.75+.25*Math.sin(1.7*e))*(.4+.6*o)}function it(e,t,n,r,i){let a=2*Math.PI*n;e.speed=(e.speed+a*a*(t-e.value)*i)/(1+2*r*a*i),e.value+=e.speed*i}function at(e){let{head:t,phrase:n,tilt:r}=e.voice;return{nod:J.nod*t.value,lift:J.rise*n.value-J.drop*t.value,roll:J.roll*r.value}}function ot(e){e.ripple=null,e.blink=null,e.voice.level=0;for(let t of Re){let n=e.springs[t];(n.due.length||n.to!==0)&&(n.due=[],n.to=0,n.hz=K.settle,n.damping=1)}}function st(e){ot(e);for(let t of Re)e.springs[t].value=e.springs[t].speed=0;e.trail.x=e.trail.y=e.trail.vx=e.trail.vy=0,e.swell.value=e.swell.speed=0;let t=e.voice;for(let e of[t.quick,t.head,t.phrase,t.tilt])e.value=e.speed=0;t.quiet=J.breath}function ct(e){let t=e.springs,n=at(e);return{down:q.nod*(t.nod.value+n.nod)/Ve.nod-q.lift*(t.lift.value+n.lift)/Ve.lift+q.sag*t.sag.value/Ve.sag,across:q.roll*(t.roll.value+n.roll)/Ve.roll+q.turn*t.turn.value/Ve.turn+q.sway*t.sway.value/Ve.sway}}function lt(e,t){if(t<=0)return;let n=Math.ceil(t/K.step),r=t/n;for(let t=0;t<n;t++){e.since+=r;for(let t of Re){let n=e.springs[t];for(;n.due.length&&n.due[0].time<=e.since;){let e=n.due.shift();n.to=e.to,n.hz=e.hz,n.damping=e.damping}let i=2*Math.PI*n.hz;n.speed=(n.speed+i*i*(n.to-n.value)*r)/(1+2*n.damping*i*r),n.value+=n.speed*r}let t=e.voice;t.clock+=r;let n=t.level===null?rt(t.clock):t.level;n>0?(t.quiet>=J.breath&&(t.side=-t.side),t.quiet=0):t.quiet+=r;let i=t.quiet<J.breath?t.amount:0;it(t.quick,n*t.amount,J.hz,1,r),it(t.head,n*t.amount,J.headHz,J.headDamping,r),it(t.phrase,i,J.phraseHz,1,r),it(t.tilt,i*t.side,J.phraseHz,1,r);let{down:a,across:o}=ct(e),s=e.trail,c=2*Math.PI*q.hz;s.vx=(s.vx+c*c*(o-s.x)*r)/(1+2*q.damping*c*r),s.vy=(s.vy+c*c*(a-s.y)*r)/(1+2*q.damping*c*r),s.x+=s.vx*r,s.y+=s.vy*r;let l=e.swell;l.speed=(l.speed+c*c*(Math.sqrt(a*a+o*o)-l.value)*r)/(1+2*q.damping*c*r),l.value+=l.speed*r}for(let t of Re){let n=e.springs[t],r=K.rest*Ve[t];!n.due.length&&n.to===0&&Math.abs(n.value)<r&&Math.abs(n.speed)<10*r&&(n.value=n.speed=0)}let i=e.voice;if(i.level===0&&i.quiet>=J.breath)for(let e of[i.quick,i.head,i.phrase,i.tilt])Math.abs(e.value)<K.rest&&Math.abs(e.speed)<10*K.rest&&(e.value=e.speed=0);let{down:a,across:o}=ct(e),s=e.trail;a===0&&o===0&&Math.max(Math.abs(s.x),Math.abs(s.y))<q.rest&&Math.max(Math.abs(s.vx),Math.abs(s.vy))<10*q.rest&&(s.x=s.y=s.vx=s.vy=0);let c=e.swell;a===0&&o===0&&Math.abs(c.value)<q.rest&&Math.abs(c.speed)<10*q.rest&&(c.value=c.speed=0)}var ut=()=>({flowX:0,flowY:0,swirl:0,fur:1,slideX:0,slideY:0});function dt(e,t){let{x:n,y:r}=e.trail,i=Math.hypot(n,r),a=(e,t)=>i>0?gt(e*i,t)/i:e,o=a(q.colour,q.colourMost),s=a(q.front,q.frontMost);t.flowX=o*n,t.flowY=-o*r,t.swirl=q.swirl*t.flowY;let c=q.fur*e.swell.value;return t.fur=(1+gt(c,c<0?q.furLeast:q.furMost))*(1+J.fur*Math.max(0,e.voice.quick.value)),t.slideX=s*n,t.slideY=-s*r,t}var ft=e=>Math.min(1,Math.max(0,e.springs.pause.value)),pt=e=>K.flowPush*Math.max(0,e.springs.push.value)+J.push*Math.max(0,e.voice.quick.value);function mt(e,t){let n=Math.max(1,Math.abs(t));return gt(t+gt(e.springs.turn.value,K.turnMost),[n,n+.2])}var ht=e=>e.springs.sway.value;function gt(e,[t,n]){let r=Math.abs(e);return r<=t?e:Math.sign(e)*(t+(n-t)*Math.tanh((r-t)/(n-t)))}function _t(e,t,n){Ee(e,n);let r=t.springs,i=gt(r.wide.value,K.wideMost),a=gt(r.squint.value,K.squintMost),o=at(t);return n.nod+=r.nod.value+o.nod,n.lift+=r.lift.value+o.lift,n.roll+=r.roll.value+o.roll,n.gazeX+=gt(r.gazeX.value,K.gazeMost),n.gazeY+=gt(r.gazeY.value,K.gazeMost),n.eyeSize*=(1+K.wideSize*i)*(1+K.squintSize*a),n.eyeTall*=(1+K.wideTall*i)*(1+K.squintTall*a),n.lidTop+=K.wideLids*i,n.lidBottom+=K.wideLids*i,n.sag+=r.sag.value-J.shoulders*t.voice.phrase.value,n.lean+=r.lean.value+J.lean*t.voice.phrase.value,n}var vt=[`idle`,`listening`,`thinking`,`speaking`,`working`],yt=[`eyeTilt`,`gazeX`,`gazeY`,`nod`,`roll`,`lean`,`lift`,`sag`,`swirl`],bt=[`eyeWide`,`eyeTall`,`eyeSize`,`glow`,`shoulders`],xt=[`fur`,`furPace`,`furRag`,`furFine`,`furLength`],St={idle:null,listening:{hue:40,flow:.4,add:{eyeTilt:-15,nod:.07,lean:.07,lift:.01,sag:-.008},times:{eyeWide:1.08,eyeTall:1.14,eyeSize:1.2,shoulders:.98},waves:{fur:1.35,furPace:.3}},thinking:{hue:-40,flow:1.5,add:{eyeTilt:-11,gazeX:.9,gazeY:1.3,nod:-.1,roll:.1,swirl:.5},times:{eyeSize:.96,shoulders:.98},waves:{fur:.8,furPace:1.6,furLength:.6}},speaking:{hue:-20,flow:2.5,add:{nod:.02,lean:.03,lift:.006},times:{eyeTall:1.05,eyeSize:1.1,glow:1.4},waves:{fur:1.05,furPace:1.1}},working:null};function Ct(e){let t=St[e],n={hue:t?.hue??0,flowPace:t?.flow??1};for(let e of yt)n[e]=t?.add[e]??0;for(let e of bt)n[e]=t?.times[e]??1;for(let e of xt)n[e]=t?.waves[e]??1;return n}var wt=Object.fromEntries(vt.map(e=>[e,Ct(e)]));function Tt(e,t,n){Ee(e,n);let r=typeof t==`string`?wt[t]:t;n.hue+=r.hue*n.hueTake,n.flowPace*=r.flowPace;for(let e of yt)n[e]+=r[e];for(let e of bt)n[e]*=r[e];for(let e of xt)n[e]*=r[e];return n}var Et=1/120,Dt=-1.25,Ot=-1.05,kt=.02,At=8,jt=.1,Mt=(e,t=0)=>{let n=.35*Math.sin(e*1.7),r=Math.sqrt(1-n*n),i={x:Math.cos(e)*r,y:Math.sin(e)*r,z:n},a=Math.abs(t),o=i.x*(1-a)+.18*Math.sin(e)*a,s=i.y*(1-a)+Math.sign(t)*a,c=i.z*(1-a)+.1*a,l=Math.hypot(o,s,c)||1;return{x:o/l,y:s/l,z:c/l}};function Nt(){return{amount:0,speed:0,spin:0,spinSpeed:0,spun:!1,turned:0,wobble:0,wobbleSpeed:0,waves:[{...Mt(.4),front:Dt},{...Mt(.4),front:99}],heading:.4,lead:Dt}}function Pt(e,t,n,r,i,a){let o=2*Math.PI*r,s=t+(o*o*(n-e)-2*i*o*t)*a;return[e+s*a,s]}var Ft=(e,t,n)=>{let r=Math.min(Math.max((n-e)/(t-e),0),1);return r*r*(3-2*r)},It=(e,t)=>e*(.11+1.2*t);function Lt(e,t,n,r){let i=It(n,r)+kt;return e.front<=-1-i||e.front>=1+1.1*t+i}function Rt(e,t,n,r){return Lt(e.waves[1],t,n,r)?1:Lt(e.waves[0],t,n,r)?0:-1}function zt(e,t,n,r,i,a,o=1,s=M.spikeGap){for(let n of e.waves)n.front+=a*t*(n.fast??1);e.lead+=a*t;let c=Math.max(M.waveGap,.55*n+.02)+(1-i)*1.8,l=()=>(e.heading+=2.4,e.lead=Dt,e.amount>=1&&(e.wobbleSpeed-=M.waveKnock),{...Mt(e.heading,r),front:Dt});if(e.waves[0].fast===void 0&&e.waves[1].fast===void 0)e.waves[0].front>=c&&(e.waves=[l(),e.waves[0]]);else if(e.lead>=c){let t=Rt(e,n,o,s);t>=0&&(e.waves=[l(),e.waves[1-t]])}}function Bt(e,t,n,r,i,a){let o=Rt(e,n,r,i);if(o>=0)return t.wait>0?!1:(e.waves=[{...t.across===0?Mt(e.heading,t.up):Mt(t.across>0?0:Math.PI),front:Math.min(Ot,-1-It(r,i)-kt),fast:t.fast},e.waves[1-o]],!0);if(!t.begun)return!1;let s=e.waves[0].front>=e.waves[1].front?e.waves[0]:e.waves[1],c=1+1.1*n+It(r,i)+kt-s.front;return c>At*(t.wait+jt)||(s.front+=Math.min(t.wait>0?c*Math.min(1,a/t.wait):c,At*a),s.fast=s.fast??1),!1}function Vt(e,t,n,r,i,a,o,s,c,l,u,d=.5,f=1,p=M.spikeGap){let m=+!!t;if(n!==null)e.amount=n,e.spin=n,e.wobble=0;else if(r)e.amount=m,e.spin=0,e.wobble=0,e.spun=t;else{!t&&e.spun&&(e.spun=!1,e.spin=Math.min(1,Math.max(0,d)),e.spinSpeed=0);let n=Math.max(1,Math.ceil(u/Et));for(let r=0;r<n;r++){let r=Math.max(-M.pace,Math.min(M.pace,(m-e.amount)*M.landing));e.speed+=(r-e.speed)*Math.min(1,u/n*M.ease),e.amount+=e.speed*(u/n);let i=Math.max(-M.spinPace,Math.min(M.spinPace,((e.spun?0:m)-e.spin)*M.spinLanding));e.spinSpeed+=(i-e.spinSpeed)*Math.min(1,u/n*M.ease),e.spin+=e.spinSpeed*(u/n),!t&&e.spin<0&&(e.spin=0,e.spinSpeed=0),[e.wobble,e.wobbleSpeed]=Pt(e.wobble,e.wobbleSpeed,M.wobblePush*e.speed-M.stirPush*Math.min(a,4),M.wobbleHz,M.wobbleDamping,u/n)}Math.abs(e.amount-m)<.0015&&Math.abs(e.speed)<.01&&(e.amount=m,e.speed=0),t&&!e.spun&&e.spin>.9985&&(e.spun=!0,e.spin=0,e.spinSpeed=0)}e.amount=Math.min(Math.max(e.amount,0),1),e.turned=e.spin*Ft(.45,.9,e.amount),r?(e.waves=[{...Mt(.4),front:.15},{...Mt(.4),front:99}],e.lead=.15):zt(e,o*(1+.6*i),s,c,l,u,f,p)}function Ht(e,t,n,r,i){let a=i*t.flowPace*n*(1+pt(r));e.x+=a*t.flowX,e.y+=a*t.flowY,e.swirl+=a*(.4+t.swirl)}function Ut(e,t,n){return n.x=e.x+t.flowX,n.y=e.y+t.flowY,n.swirl=e.swirl+t.swirl,n}function Wt(e,t){return e.front+t.slideX*e.x+t.slideY*e.y}var Gt={pace:4,slowest:.2,late:.12};function Kt(e,t,n){return{length:e.furLength*t/.6,rag:e.furRag,gap:M.spikeGap*n*e.furFine}}function qt(e,t,n,r,i){let a=$e(e);if(!a)return;let o=Gt.pace*Math.sqrt(a.speed)/Math.max(n.furPace,Gt.slowest);(Bt(t,{...a,fast:o},r.length,r.rag,r.gap,i)||a.wait<-Gt.late)&&et(e)}function Jt(e,t,n){let r=Math.max(0,Math.min(1,(n-e)/(t-e)));return r*r*(3-2*r)}function Yt(e,t,{amount:n,radius:r,feel:i,spikiness:a}){let o=Math.max(t.wide,t.half),s=Jt(.48,.9,n),c=o/.73,l=c+(r/.66-c)*s,u=i.sproutTall*Math.sqrt(t.wide*t.half)/F,d=t.half*i.headTall+2*u+(.2+.12*i.sproutUp)*o,f=Jt(.2,.8,i.sprout)*Math.min(1,a/oe)*(1-Jt(0,.3,n)),p=Math.max(0,d-c)*f;return{unit:Math.min(e.width,e.height)/(2*(l+.6*p)),lift:-.4*p}}var Xt=A.length,Zt=j.length,Qt=`
uniform vec3 uRamp[${Xt}];
uniform float uSlide;    // how far the head's bands are pushed by the flow, as a share of the ramp
uniform vec3 uFlowed;    // how far the colours have travelled across, up, and round
uniform vec3 uFlow;      // which way they travel, as a direction, and how hard they swirl
uniform vec4 uPatch[${Zt}];      // x, y, radius, unused
uniform vec3 uPatchColor[${Zt}];

// A point along the head's ramp, 0 at the crown and 1 at the chin.
vec3 rampAt(float along) {
  float t = clamp(along, 0.0, 1.0) * float(${Xt-1});
  vec3 color = uRamp[0];
  for (int i = 1; i < ${Xt}; i++) {
    color = mix(color, uRamp[i], clamp(t - float(i) + 1.0, 0.0, 1.0));
  }
  return color;
}

// Where on the ramp a point of the head sits. local.y runs from -1 at the chin
// to 1 at the crown. rim is 0 facing the viewer and 1 at the outline.
float rampPlace(vec3 local, float rim) {
  // The outline reads a little further up the ramp, so the bands curve with the head.
  // The colours never sit still. They are twisted round the middle of the head
  // by the feeling's swirl, and ripples of colour travel the way it flows.
  float twist = uFlow.z * 0.9 * sin(uFlowed.z * 1.7 - 2.4 * length(local.xy));
  float c = cos(twist), s = sin(twist);
  vec2 at = vec2(c * local.x - s * local.y, s * local.x + c * local.y);
  float slide = uSlide * (uFlow.x * sin(3.2 * at.x - 3.0 * uFlowed.x + 1.3 * at.y)
    + uFlow.y * sin(3.2 * at.y - 3.0 * uFlowed.y + 1.1 * at.x)
    + 0.35 * sin(uFlowed.z * 1.3 + 2.0 * at.x));
  return (1.0 - at.y) * 0.5 - 0.1 * rim * rim + slide;
}

vec3 headColour(vec3 local, float rim) {
  vec3 color = rampAt(rampPlace(local, rim));
  // The chin's colour runs up the jaw line.
  float jaw = 0.8 * rim * rim * rim * smoothstep(0.1, -0.8, local.y);
  return mix(color, uRamp[${Xt-1}], jaw);
}

// p is in figure units, with the head's centre at the origin.
vec3 bodyColour(vec2 p) {
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int i = 0; i < ${Zt}; i++) {
    vec2 d = p - uPatch[i].xy;
    float w = exp(-dot(d, d) / (uPatch[i].z * uPatch[i].z));
    sum += uPatchColor[i] * w;
    total += w;
  }
  return sum / max(total, 1e-5);
}
`,$t=e=>e.toFixed(5),en=72,tn=`
uniform float uBall;     // 0 the figure, 1 the ball
uniform float uSpin;     // how far the forming ball has turned, in radians
uniform float uBallR;    // the ball's radius, in units
uniform float uWobble;   // the ball's jiggle. Above 0 it stands taller, below 0 it sits wider
uniform vec4 uWaveA;     // the way a wave runs across the ball, and where its front is along that way
uniform vec4 uWaveB;     // the wave before it, still leaving
uniform float uRag;      // how ragged a wave's front is. 1 is the plain ball's
uniform vec3 uSpike;     // angle between spikes in radians, the tallest spike in units, the wave's length in radii

const vec2 BALL_AT = vec2(${$t(M.centre.x)}, ${$t(M.centre.y)});
const float SPIKE_FILL = 0.92;   // how much of its place in the lattice a spike's foot fills

float hash2(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

// Set once a pixel in main(): how far the head has become the ball, the ball's
// turn, how far the spikes have come out, and where the eyes are on the ball.
float gShape;
mat3 gSpin;
float gGrow;
vec2 gEyeLeft;
vec2 gEyeRight;
float gEyeClear;

// A turn about an axis leaning a little off upright, so the ball's colours wobble as it spins.
mat3 spinMatrix(float angle) {
  const vec3 a = vec3(0.2873, 0.9578, 0.0);
  float c = cos(angle), s = sin(angle), k = 1.0 - c;
  return mat3(
    c + a.x * a.x * k, a.y * a.x * k + a.z * s, a.z * a.x * k - a.y * s,
    a.x * a.y * k - a.z * s, c + a.y * a.y * k, a.z * a.y * k + a.x * s,
    a.x * a.z * k + a.y * s, a.y * a.z * k - a.x * s, c + a.z * a.z * k);
}

float smax(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (a - b) / k, 0.0, 1.0);
  return mix(b, a, h) + k * h * (1.0 - h);
}

float smin(float a, float b, float k) {
  return -smax(-a, -b, k);
}

// How unsettled the ball is. Most while it is half formed, none at either end.
float doughy() {
  return 4.0 * uBall * (1.0 - uBall);
}

// Multiplying a point by this brings the jiggling ball back to a round one.
// Taller means narrower, so it keeps its volume.
vec3 ballStretch() {
  float tall = exp(0.3 * uWobble);
  return vec3(sqrt(tall), 1.0 / tall, sqrt(tall));
}

// The most the surface swells in or out.
float swellMost() {
  return uBallR * (0.035 + 0.13 * doughy());
}

// How far the liquid's surface swells beyond the radius, in a direction. Slow
// rolling lobes. Large while the ball forms, and never quite gone.
float ballSwell(vec3 dir) {
  float roll = sin(dot(dir, vec3(2.1, 1.3, -1.7)) + 1.5 * uClock + 6.0 * uBall)
    + 0.7 * sin(dot(dir, vec3(-1.6, 2.4, 1.1)) * 1.6 - 2.2 * uClock + 2.0);
  return swellMost() * roll / 1.7;
}

// The ball without its spikes, about its own middle.
float ballDistance(vec3 q) {
  vec3 stretch = ballStretch();
  vec3 s = q * stretch;
  float r = length(s);
  return (r - uBallR - ballSwell(s / max(r, 1e-4))) / max(stretch.x, stretch.y);
}

// The middle of the spike nearest a direction, and a number of its own from 0
// to 1. The spikes sit in rows round the ball, each row shifted half a step
// from the one below.
vec4 spikeNear(vec3 dir) {
  float gap = uSpike.x;
  float row = floor(asin(clamp(dir.y, -1.0, 1.0)) / gap + 0.5);
  float lat = clamp(row * gap, -1.5708, 1.5708);
  float count = max(floor(6.2832 * cos(lat) / gap + 0.5), 1.0);
  float pace = 6.2832 / count;
  float shift = mod(row, 2.0) * 0.5 * pace;
  float col = floor((atan(dir.z, dir.x) - shift) / pace + 0.5);
  float lon = col * pace + shift;
  return vec4(cos(lat) * cos(lon), sin(lat), cos(lat) * sin(lon), hash2(vec2(row + 61.0, mod(col, count) + 17.0)));
}

// How far one wave has lifted a spike, 0 to 1. The front is not a straight
// line: it bends, and each spike answers a little early or late. Behind the
// front the spikes stay up for the wave's length, then drop.
float waveLift(vec3 middle, float own, vec4 wave) {
  float bend = 0.07 * sin(dot(middle, vec3(3.1, -2.3, 1.7)) * 2.0 + 1.3 * wave.w)
    + 0.04 * sin(dot(middle, vec3(-2.2, 4.1, 3.3)) * 2.6);
  float behind = wave.w - dot(middle, wave.xyz) + uRag * (bend + (own - 0.5) * 2.4 * uSpike.x);
  float len = uSpike.z * mix(0.7, 1.1, fract(own * 7.31));
  float up = smoothstep(0.0, 1.5 * uSpike.x + 0.02, behind);
  float down = 1.0 - smoothstep(0.5 * len, len, behind);
  // Tallest just behind the front.
  return up * down * (0.75 + 0.25 * exp(-behind / (0.3 * len + 0.02)));
}

// How far the waves have lifted a spike on the figure, 0 to 1, with the same floor as the ball's.
float furLift(vec3 middle, float own) {
  return 0.06 + 0.94 * max(waveLift(middle, own, uWaveA), waveLift(middle, own, uWaveB));
}

// How tall a spike stands, as a share of the tallest.
float spikeLift(vec4 near) {
  float lift = max(waveLift(near.xyz, near.w, uWaveA), waveLift(near.xyz, near.w, uWaveB));
  // Never quite flat, so the whole ball keeps its grain.
  lift = 0.06 + 0.94 * lift;
  // None over the eyes.
  if (near.z > 0.0) {
    vec2 at = near.xy * uBallR;
    lift *= smoothstep(1.0, 1.7, min(length(at - gEyeLeft), length(at - gEyeRight)) / gEyeClear);
  }
  return lift;
}

// How far a point is from the nearest spike or from the ball under it. Below 0
// it is inside. across: sideways from the spike's axis. above: height over the
// ball's surface. tall: the spike's height. A spike is a cone, so it ends in a point.
float spikeGap(float across, float above, float tall) {
  if (tall <= 1e-5) return above;
  float wide = 0.5 * SPIKE_FILL * uSpike.x * uBallR;
  float side = (across / wide + above / tall - 1.0) * wide * tall / sqrt(wide * wide + tall * tall);
  return min(above, side);
}

// One look at the ball along a ray, at one distance. Returns how far that
// point is from the surface, spikes included.
float ballGapAt(vec3 s, out vec4 near, out float tall, out float above) {
  float r = length(s);
  vec3 dir = s / max(r, 1e-4);
  above = r - uBallR - ballSwell(dir);
  tall = 0.0;
  near = vec4(0.0);
  float most = uSpike.y * gGrow;
  if (most <= 0.0 || above >= most) return above;
  near = spikeNear(dir);
  float across = length(dir - near.xyz) * uBallR;
  if (across >= 0.5 * SPIKE_FILL * uSpike.x * uBallR) return above;
  tall = most * spikeLift(near);
  return spikeGap(across, above, tall);
}

// Finds where a ray meets the ball, spikes and all. The spikes are too fine
// and too steep to be found by stepping on a distance, so the ray is walked
// through the layer they stand in, three looks to a spike, and the crossing is
// then narrowed down. o and d are the ray in the ball's own frame.
// Returns x: how solid the pixel is, 0 to 1. y: how high up a spike the point
// is, as a share of the tallest. z: how far the spike it struck has risen, 0
// to 1. foot is the point on the ball's surface under it.
vec3 ballWalk(vec3 o, vec3 d, float edge, out vec3 foot) {
  foot = vec3(0.0);
  vec3 stretch = ballStretch();
  vec3 so = o * stretch;
  vec3 sd = d * stretch;
  float aa = dot(sd, sd), bb = dot(so, sd), cc = dot(so, so);
  float most = uSpike.y * gGrow;
  float outer = uBallR + swellMost() + most + edge;
  float found = bb * bb - aa * (cc - outer * outer);
  if (found <= 0.0) return vec3(0.0);
  float from = (-bb - sqrt(found)) / aa;
  float to = (-bb + sqrt(found)) / aa;
  // Once inside this, the ray is under the surface whatever the swell.
  float inner = uBallR - swellMost() - 0.002;
  float under = bb * bb - aa * (cc - inner * inner);
  if (under > 0.0) to = (-bb - sqrt(under)) / aa;

  // How far the ray passes from the middle sets how fast it crosses spikes.
  float miss = sqrt(max(cc - bb * bb / aa, 0.0));
  float pace = min(uSpike.x / 3.0 * uBallR * uBallR / (max(miss, 1e-4) * sqrt(aa)), (to - from) / 5.0);
  pace = max(pace, (to - from) / ${en}.0);

  vec4 near;
  float tall;
  float above;
  float t = from;
  float before = from;
  float nearest = 1.0;
  float nearestAt = from;
  bool hit = false;
  float risen = 0.0;
  for (int i = 0; i <= ${en}; i++) {
    t = min(from + pace * float(i), to);
    float gap = ballGapAt(so + sd * t, near, tall, above);
    if (gap < 0.0) { hit = true; break; }
    if (gap < nearest) { nearest = gap; nearestAt = t; }
    before = t;
    if (t >= to) break;
  }
  if (hit) {
    // Narrowed down against the spike that was struck.
    vec4 struck = near;
    float struckTall = tall;
    float outside = before;
    risen = struckTall / max(most, 1e-5);
    for (int i = 0; i < 6; i++) {
      float mid = 0.5 * (outside + t);
      vec3 s = so + sd * mid;
      float r = length(s);
      vec3 dir = s / max(r, 1e-4);
      float over = r - uBallR - ballSwell(dir);
      float gap = spikeGap(length(dir - struck.xyz) * uBallR, over, struckTall);
      if (gap < 0.0) t = mid; else outside = mid;
    }
  } else {
    // A ray that skims the ball between two looks is measured where it passes closest.
    float middle = -bb / aa;
    if (middle > from && middle < to) {
      float gap = ballGapAt(so + sd * middle, near, tall, above);
      if (gap < nearest) { nearest = gap; nearestAt = middle; }
    }
    t = nearestAt;
  }
  vec3 s = so + sd * t;
  float r = length(s);
  vec3 dir = s / max(r, 1e-4);
  float ground = uBallR + ballSwell(dir);
  foot = dir * ground / stretch;
  float high = clamp((r - ground) / max(uSpike.y, 1e-4), 0.0, 1.0);
  return vec3(hit ? 1.0 : 1.0 - smoothstep(0.0, edge, nearest), high, risen);
}
`;function nn(e,t,n,r,i){let a=i*i,o=a*i;return((1-3*i+3*a-o)*e+(4-6*a+3*o)*t+(1+3*i+3*a-3*o)*n+o*r)/6}function rn(e){let t=e.length,n=[2*e[0][0]-e[1][0],e[1][1]],r=[2*e[t-1][0]-e[t-2][0],2*e[t-1][1]-e[t-2][1]],i=[n,...e,r],a=(e,t)=>nn(i[e][0],i[e+1][0],i[e+2][0],i[e+3][0],t),o=(e,t)=>nn(i[e][1],i[e+1][1],i[e+2][1],i[e+3][1],t),s=[];for(let e=0;e<t-1;e++)s.push(a(e,0));let c=s[0],l=a(t-2,1);return e=>{if(e<=c)return o(0,0);if(e>=l)return o(t-2,1);let n=0;for(;n<t-2&&e>s[n+1];)n++;let r=0,i=1;for(let t=0;t<32;t++){let t=(r+i)/2;a(n,t)<e?r=t:i=t}return o(n,(r+i)/2)}}function an(e){let t=[];for(let n=0;n<512;n++){let r=-1+2*n/511,i=r<e.mid,a=Math.min(1,i?(e.mid-r)/(e.mid+1):(r-e.mid)/(1-e.mid)),o=i?e.low:e.high;t.push(e.wide*Math.max(0,1-a**+o)**(1/o))}return t}var on=1.1;function sn(e){return{name:e.name,half:e.half,widths:an(e),full:an({...e,low:e.low+on}),wide:e.wide,depth:e.depth,drift:0,pivot:e.pivot*e.half,eyes:{x:e.eyes.fx*e.wide,y:e.eyes.fy*e.half,halfWide:e.eyes.w/2,halfTall:e.eyes.h/2,tilt:e.eyes.tilt,pill:e.eyes.pill,swing:e.eyes.swing}}}var cn={fy:.05,w:.03,h:.052,tilt:0,pill:1,swing:0},ln={fx:.58,fy:-.15,w:.022,h:.022,tilt:0,pill:1,swing:0},un={fx:.49,fy:.15,w:.052,h:.036,tilt:0,pill:1,swing:.5},dn={fx:.42,fy:-.05,w:.058,h:.062,tilt:0,pill:1,swing:0},fn={fx:.5,fy:.15,w:.052,h:.1,tilt:0,pill:1,swing:0},pn={fx:.45,fy:-.15,w:.08,h:.08,tilt:0,pill:1,swing:0},mn={fx:.6,fy:0,w:.052,h:.06,tilt:0,pill:1,swing:0},hn=1.1,gn={small:sn({name:`Small`,half:.105,wide:.115,mid:-.1,low:2.1,high:2,depth:hn,pivot:-.24,eyes:ln}),capsule:sn({name:`Capsule`,half:.19,wide:.105,mid:0,low:3.2,high:3.2,depth:hn,pivot:-.42,eyes:fn}),big:sn({name:`Big`,half:.17,wide:.16,mid:-.15,low:2.3,high:2.1,depth:hn,pivot:-.41,eyes:dn}),block:sn({name:`Block`,half:.12,wide:.125,mid:.6,low:2.6,high:2.95,depth:hn,pivot:-.3,eyes:un}),pebble:sn({name:`Pebble`,half:.115,wide:.16,mid:-.1,low:1.9,high:1.8,depth:hn,pivot:-.26,eyes:{...cn,fx:.41}}),drop:sn({name:`Drop`,half:.17,wide:.12,mid:-.35,low:2.2,high:1.55,depth:hn,pivot:-.42,eyes:{...cn,fx:.4}}),dome:sn({name:`Dome`,half:.13,wide:.135,mid:-.7,low:5,high:2,depth:hn,pivot:-.35,eyes:pn}),loaf:sn({name:`Loaf`,half:.095,wide:.19,mid:0,low:3.2,high:3.2,depth:hn,pivot:-.16,eyes:mn})},_n=Object.keys(gn),vn=.7;function yn(e,t,n={}){let r=rn(t),i=[];for(let e=0;e<512;e++)i.push(r(vn*(1-e/511)));let a=i[511],o=Math.max(...i),s=n.neck??t[0][1];for(let e=0;e<512;e++){let t=i[e]+(s-a)*(1-Math.min(1,Math.max(0,(i[e]-a)/(o-a))));i[e]=s+(t-s)*(n.shoulders??1)}return{name:e,widths:i,top:0,base:-.7,neck:s,widest:Math.max(...i)}}var bn={mountain:yn(`Mountain`,[[0,.058],[.025,.066],[.07,.24],[.14,.335],[.3,.385],[.7,.4]],{shoulders:.9}),column:yn(`Column`,[[0,.06],[.03,.13],[.08,.165],[.2,.175],[.7,.18]],{neck:.045}),square:yn(`Square`,[[0,.05],[.03,.05],[.05,.085],[.085,.29],[.125,.338],[.3,.35],[.7,.35]],{neck:.047}),longneck:yn(`Long neck`,[[0,.03],[.1,.032],[.16,.06],[.26,.16],[.45,.22],[.7,.25]]),slight:yn(`Slight`,[[0,.04],[.04,.1],[.12,.15],[.6,.19]]),shrug:yn(`Shrug`,[[0,.055],[.02,.062],[.05,.2],[.09,.238],[.16,.25],[.7,.26]]),taper:yn(`Taper`,[[0,.035],[.05,.045],[.1,.11],[.2,.14],[.45,.17],[.7,.2]])},xn=Object.keys(bn),Sn=.03,Cn=.15,wn=63,Tn=.8,En=.004,Z={deep:[.96,1.04],deepFrom:-.64,deepTo:.43,driftFrom:-.75,driftTo:.64},Dn=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)},Q=(e,t,n)=>e+(t-e)*n;function On(e){let t=1/0;for(let n=0;n<512;n++){let r=-e.half+2*e.half*n/511,i=r/e.half,a=e.depth*Q(Z.deep[0],Z.deep[1],Dn(Z.deepFrom,Z.deepTo,i)),o=e.drift*e.wide*Q(1,-1,Dn(Z.driftFrom,Z.driftTo,i));for(let i=0;i<32;i++){let s=2*Math.PI*i/32;t=Math.min(t,Math.hypot(e.widths[n]*Math.cos(s),r-e.pivot,o+e.widths[n]*a*Math.sin(s)))}}return t*Tn-En}function kn(e,t){return bn[t].neck<=On(gn[e])}_n.flatMap(e=>xn.filter(t=>kn(e,t)).map(t=>({head:e,body:t})));var An={keeper:{head:`small`,body:`mountain`,sink:.045},visitor:{head:`capsule`,body:`slight`,sink:.03},sprout:{head:`big`,body:`slight`,sink:.035},sentinel:{head:`block`,body:`square`,sink:.01},lantern:{head:`pebble`,body:`column`,sink:.03},flame:{head:`drop`,body:`taper`,sink:.03},warden:{head:`dome`,body:`square`,sink:.03}},jn=Object.keys(An);function Mn(e){return jn.find(t=>An[t].head===e.head&&An[t].body===e.body)??null}var Nn=.775,Pn=.19,Fn=.88,In=(e,t)=>{let n=Math.min(1,Math.max(0,t))*(e.length-1),r=Math.min(e.length-2,Math.floor(n));return Q(e[r],e[r+1],n-r)};function Ln(e,t,n){let r=Nn*n,i=t-Pn*t,a=new Float32Array(181);for(let n=0;n<=180;n++){let o=Math.PI*n/180,s=Math.sin(o)*r,c=Math.cos(o)*i,l=0,u=4;for(let n=0;n<24;n++){let n=.5*(l+u);Math.abs(c*n)<=t&&s*n<=In(e,(c*n+t)/(2*t))?l=n:u=n}a[n]=Math.min(1,Fn*l)}return a}function Rn(e,t){return In(e.pulls,Math.abs(t-2*Math.PI*Math.round(t/(2*Math.PI)))/Math.PI)}function zn(e){let t=gn[e.head],n=bn[e.body],r=Mn(e),i=Math.min(-t.half+(r?An[r].sink:Sn),t.pivot),a=Float32Array.from(t.widths),o={wide:t.wide,half:t.half,pivot:t.pivot,depth:t.depth,drift:t.drift,eyes:{...t.eyes},top:i,base:i+n.base-n.top,neck:n.neck,widest:n.widest,head:a,full:Float32Array.from(t.full),body:Float32Array.from(n.widths),turn:38,pulls:Ln(a,t.half,t.wide)},s=Math.asin(Math.min(1,t.eyes.x/Vn(o,t.eyes.y)))*180/Math.PI;return o.turn=Math.min(38,wn-s),o}function Bn(e,t,n){let r=(e,t)=>e.map((e,r)=>Q(e,t[r],n)),i={};for(let r of Object.keys(e.eyes))i[r]=Q(e.eyes[r],t.eyes[r],n);return{wide:Q(e.wide,t.wide,n),half:Q(e.half,t.half,n),pivot:Q(e.pivot,t.pivot,n),depth:Q(e.depth,t.depth,n),drift:Q(e.drift,t.drift,n),eyes:i,top:Q(e.top,t.top,n),base:Q(e.base,t.base,n),neck:Q(e.neck,t.neck,n),widest:Q(e.widest,t.widest,n),head:r(e.head,t.head),full:r(e.full,t.full),body:r(e.body,t.body),turn:Q(e.turn,t.turn,n),pulls:r(e.pulls,t.pulls)}}function Vn(e,t){let n=Math.min(1,Math.max(0,(t+e.half)/(2*e.half)))*511,r=Math.min(510,Math.floor(n));return Q(e.head[r],e.head[r+1],n-r)}function Hn(e,t){for(let n=511;n>0;n--){if(e.head[n-1]>=t){let r=e.head[n-1]-e.head[n],i=r>1e-6?(e.head[n-1]-t)/r:0;return-e.half+2*e.half*(n-1+Math.min(1,Math.max(0,i)))/511}if(e.head[n-1]<e.head[n])return-e.half+2*e.half*n/511}return-e.half}function Un(e,t){let{x:n,y:r,halfWide:i,halfTall:a}=e.eyes,o=1/0;for(let t of[r-a,r,r+a])o=Math.min(o,Vn(e,t));let s=(o-.008-n-t)/i,c=(n-.004)/i;return Math.max(.3,Math.min(s,c))}function Wn(e,t=new Uint8Array(6144)){let n=1e-6,r=1e-6;for(let t=0;t<512;t++)n=Math.max(n,e.head[t]*e.head[t],e.full[t]*e.full[t]),r=Math.max(r,e.body[t]);return[{values:e.head,range:n,power:2},{values:e.full,range:n,power:2},{values:e.body,range:r,power:1}].forEach(({values:e,range:n,power:r},i)=>{for(let a=0;a<512;a++){let o=Math.round(Math.min(Math.max(e[a]**r/n,0),1)*65535),s=(i*512+a)*4;t[s]=o>>8,t[s+1]=o&255,t[s+3]=255}}),{width:512,height:3,bytes:t,headRange:n,bodyRange:r}}var Gn={place:{hz:1.25,damping:.42},aim:{hz:3.4,damping:.35},length:{hz:3.8,damping:.32}},Kn=9,qn=.13,Jn=3,Yn=.01,Xn=.2,Zn=.8;function Qn(){return{blobs:Array.from({length:13},()=>({place:0,placeSpeed:0,aim:0,aimSpeed:0,length:0,lengthSpeed:0,root:0,tip:0}))}}var $n=e=>e-Math.floor(e),er=(e,t)=>$n(Math.sin(e*127.1+t*311.7)*43758.5453),tr=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)},nr=(e,t,n)=>e+(t-e)*n,rr=e=>e-2*Math.PI*Math.round(e/(2*Math.PI));function ir(e,t,n){let r=e.pivot+(e.half-e.pivot)*n,i=e.pivot-(e.half+e.pivot)*n,a=Pn*e.half;return{top:r,x:Nn*e.wide*t,y:.5*(r-i)-a,middle:.5*(r+i),inset:a}}var ar=e=>Math.sqrt(e.wide*e.half)/F;function or(e,t,n){let r=Rn(e,n);return{x:Math.sin(n)*t.x*r,y:t.middle+Math.cos(n)*t.y*r}}function sr(e,t,n){let r=Math.sign(n),i=Math.asin(Math.max(-.99,Math.min(.99,n/t.x)));if(Rn(e,i)>=1)return i;let a=0,o=Math.PI/2;for(let r=0;r<20;r++){let r=.5*(a+o);or(e,t,r).x<Math.abs(n)?a=r:o=r}return r*.5*(a+o)}function cr(e,t,n,r,i,a){let o=Math.max(1,Math.round(e.sproutCount)),s=ir(n,r,i),c=ar(n),l=n.wide*r,u=2*Math.min(e.sproutSpread*l,.97*or(n,s,Math.PI/2).x*o/Math.max(o-1,1))/o,d=t*e.sproutBeat,f=[];for(let t=0;t<o;t++){let l=t-.5*(o-1),p=l*u,m=sr(n,s,p),h=or(n,s,m).y,g=n.pivot+(Hn(n,Math.abs(p)/r)-n.pivot)*i,_=.5+.5*Math.sin(d*.6-Math.abs(l)*.9),v=.5*_*_*_+.3*Math.sin(d*1.3+l*2.4)+.2*Math.sin(d*2.9+l*5.1),y=e.sproutTall*c*(1+v),b=g+Math.min(Math.max(s.top+y-g,0),Jn*y)*a,x=Math.max(b-h,0),ee=Math.min(e.sproutFat*c,.48*u)*Math.min(x/Math.max(b-g,.004),4);f.push({place:m,aim:-m+.1*Math.sin(d*.5+l*1.7),length:x,root:ee,tip:0})}return f}function lr(e,t,n,r){let i=Math.max(1,Math.min(13,Math.round(e.sproutCount))),a=t*e.sproutBeat,o=ar(n),s=r**.75,c=[];for(let t=0;t<i;t++){let l=t-.5*(i-1),u=a*.33+l*.37+.6*Math.sin(a*.11+l),d=nr(er(Math.floor(u),l+9),er(Math.floor(u)+1,l+9),tr(0,.18,$n(u))),f=nr(Math.sin(a+l*2.1),2*d-1,e.sproutJolt),p=nr(.12*Math.sin(a*.5+l*1.9),.5*(er(Math.floor(u+.4),l+31)-.5),e.sproutJolt),m=e.sproutAt+l*e.sproutSpread,h=e.sproutAt+l*e.sproutSpread*1.25+p,g=Math.atan2(Math.sin(h)+.9*e.sproutDroop,Math.cos(h)-.7*e.sproutDroop),_=e.sproutTall*o*r*(.85+.25*Math.sin(l*4.1+1))*(1+nr(.1,.55,e.sproutJolt)*f)+Pn*n.half;c.push({place:rr(m),aim:rr(g-m),length:_,root:e.sproutFat*o*s,tip:e.sproutBud*o*s})}return c}function ur(e,t,n,r,i,a){let o=(e.sproutUp>=.5?cr(e,t,n,r,i,a):lr(e,t,n,a)).sort((e,t)=>e.place-t.place),s=[],c=o.filter(e=>Math.abs(e.place)>Math.PI-.05);for(let e of c)s.push({...e,place:-Math.PI});for(let e of o)c.includes(e)||s.push(e);for(let e of c)s.push({...e,place:Math.PI});return Array.from({length:13},(e,t)=>s[Math.min(s.length-1,Math.floor((t+.5)/13*s.length))])}function dr(e,t,n,r,i,a){let o=2*Math.PI*r,s=t+(o*o*(n-e)-2*i*o*t)*a;return[e+s*a,s]}function fr(e,t,n,r,i,a,o,s,c){let l=tr(Xn,Zn,t.sprout)*Math.min(1,Math.max(0,o)),u=l>Yn,d=u?ur(t,n,r,i,a,l):null,f=s?1:Math.max(1,Math.ceil(c*120)),p=c/f;e.blobs.forEach((e,t)=>{let n=d?d[t]:{place:e.place,aim:e.aim,length:0,root:e.root,tip:e.tip};if((s||e.length<.004&&e.lengthSpeed<=0&&u)&&(e.place=n.place,e.aim=n.aim,e.root=n.root,e.tip=n.tip,e.placeSpeed=e.aimSpeed=0,s)){e.length=n.length,e.lengthSpeed=0;return}let r=1+.22*Math.sin(t*2.4+1);for(let t=0;t<f;t++)[e.place,e.placeSpeed]=dr(e.place,e.placeSpeed,n.place,Gn.place.hz*r,Gn.place.damping,p),[e.aim,e.aimSpeed]=dr(e.aim,e.aimSpeed,n.aim,Gn.aim.hz*r,Gn.aim.damping,p),[e.length,e.lengthSpeed]=dr(e.length,e.lengthSpeed,n.length,Gn.length.hz*r,Gn.length.damping,p),e.length<0&&(e.length=0,e.lengthSpeed=0);let i=Math.exp(-c*Kn);e.root=n.root+(e.root-n.root)*i,e.tip=n.tip+(e.tip-n.tip)*i})}function pr(e,t,n,r,i,a,o,s){let c=ir(t,r,i),l=Math.cos(n[0]),u=-Math.sin(n[0]),d=Math.cos(n[1]),f=-Math.sin(n[1]),p=Math.cos(n[2]),m=Math.sin(n[2]),h=p*l,g=-p*u*f-m*d,_=m*l,v=-m*u*f+p*d,y=(e,n,r)=>{o[r]=e*h+(n-t.pivot)*_,o[r+1]=e*g+(n-t.pivot)*v+t.pivot},b=0,x=0;return e.blobs.forEach((e,n)=>{let r=e.length*a,{x:i,y:o}=or(t,c,e.place),l=e.place+e.aim-Math.max(-1.1,Math.min(1.1,qn*e.placeSpeed));y(i,o,n*4),y(i+Math.sin(l)*r,o+Math.cos(l)*r,n*4+2);let u=Math.min(1,Math.abs(e.placeSpeed)/4),d=Math.min(1,r/c.inset);s[n*2]=e.root*d,s[n*2+1]=(e.tip+.012*u*Math.min(1,Math.max(0,r-c.inset)/.03))*d,b=Math.max(b,u),x=Math.max(x,r)}),x>.002?b:-1}var mr=e=>e.toFixed(5),hr=`
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`,gr=`
precision highp float;
const int BLOBS = 13;

uniform vec2 uRes;
uniform sampler2D uOutline;  // row 0: the head's half-widths squared, chin to crown. Row 1: the same head with its fullest jaw. Row 2: body half-widths, base to top
uniform vec2 uRange;     // what a stored 1 stands for: in the head's rows, in the body's row
uniform vec4 uHead;      // the head: widest half-width, half height, height of the point it turns about, depth as a share of width
uniform float uDrift;    // how far the head's slices drift back from jaw to crown, in units
uniform vec4 uEye;       // the right eye: its centre on the head, its half-width and half height. The left eye mirrors it
uniform float uPill;     // 0 oval eyes, 1 pills with round ends
uniform vec4 uBody;      // the body: heights of the top and base of its widths, half-width of the neck, widest half-width
uniform vec2 uBallEye;   // the eyes on the ball: how much smaller they are, and their height before that shrinking
uniform vec2 uShow;      // how strongly the fine spikes pale what they stand on: on the figure, on the ball
uniform float uUnit;     // pixels in one figure unit
uniform float uLift;     // head centre above the window centre, in units
uniform float uFace;     // 0 for the bust, 1 for the face alone
uniform vec3 uTurn;      // yaw, pitch, roll in radians
uniform vec2 uOpen;      // left and right eye, 0 dash to 1 open
uniform float uEyeSize;  // eye size as a share of the head's own
uniform vec4 uEyeForm;   // width and height as shares of the head's own eye, radians the outer corner is raised by, how much larger the right eye is
uniform vec4 uLids;      // upper lid: height and its rise towards the outer corner. Lower lid: depth and rise
uniform float uSag;      // how far the shoulders drop, in units
uniform float uFur;      // how tall the fine spikes on the head and body stand, in units
uniform vec4 uBlob[BLOBS];    // what grows out of the head: each one's root and tip, in units from the head's place on screen
uniform vec2 uBlobFat[BLOBS]; // each one's half-width at its root and at its tip
uniform vec2 uBlobs;          // 1 while any of them is out, and how softly neighbours run together, in units
uniform float uGlow;
uniform float uSoft;
uniform float uBreath;   // -1 to 1
uniform vec2 uGaze;      // how far the eyes have slid across the face, in units
uniform float uSway;     // sideways shift of the shoulders, in units
uniform float uZoom;     // 1 at rest, larger when it leans in
uniform vec2 uWide;      // how much wider than at rest: head, shoulders
uniform float uTall;     // how much taller than at rest the head is
uniform float uChin;     // 0 the head's own jaw, 1 its fullest
uniform vec2 uReach;     // how far the head pushes out towards what it looks at, in units

// Set once a pixel in main(): how full the jaw is. It is uChin at rest and fullest as the head becomes the ball.
float gChin;

uniform float uClock;    // seconds

${Qt}
${tn}

mat3 turnMatrix(vec3 turn) {
  float cy = cos(turn.x), sy = -sin(turn.x);
  float cp = cos(turn.y), sp = -sin(turn.y);
  float cr = cos(turn.z), sr = sin(turn.z);
  mat3 yaw = mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy);
  mat3 pitch = mat3(1.0, 0.0, 0.0, 0.0, cp, -sp, 0.0, sp, cp);
  mat3 roll = mat3(cr, sr, 0.0, -sr, cr, 0.0, 0.0, 0.0, 1.0);
  return roll * yaw * pitch;
}

// A 16-bit value read from two channels of one row, as a share of that row's
// range. Reading between samples still gives the right value, because the
// decoding is a plain weighted sum. v picks the row.
float tableAt(float along, float v) {
  float u = mix(0.5, 511.5, clamp(along, 0.0, 1.0)) / 512.0;
  vec4 texel = texture2D(uOutline, vec2(u, v));
  return (texel.r * 65280.0 + texel.g * 255.0) / 65535.0;
}

// The head's rows hold widths squared. Near the crown and the chin the width
// goes as a square root, so its square runs straight between samples and the
// ends come out round instead of pointed. Rows 0 and 1 are the head's own jaw
// and its fullest. A feeling fills the jaw out by reading between the two
// rows, which blends them.
float headWidth(float y) {
  return sqrt(tableAt((y + uHead.y) / (2.0 * uHead.y), (0.5 + gChin) / 3.0) * uRange.x);
}

// The shoulders widen from the neck out, so the neck keeps its own width.
// Above the top of its widths the body carries on at the width of its neck.
float bodyWidth(float y) {
  float own = tableAt((y - uBody.y) / (uBody.x - uBody.y), 5.0 / 6.0) * uRange.y;
  return uBody.z + (own - uBody.z) * uWide.y;
}

// How deep each level slice is for its width, and where its middle sits front
// to back. The slices are a little deeper towards the crown.
vec2 depthAt(float y) {
  float share = y / uHead.y;
  return vec2(
    uHead.w * mix(${mr(Z.deep[0])}, ${mr(Z.deep[1])}, smoothstep(${mr(Z.deepFrom)}, ${mr(Z.deepTo)}, share)),
    uDrift * mix(1.0, -1.0, smoothstep(${mr(Z.driftFrom)}, ${mr(Z.driftTo)}, share)));
}

// How fast the width squared changes with height. The width itself turns
// straight down at the crown and the chin, where its slope has no limit. Its
// square stays smooth there, so the distance and the facing are built on it.
float headSquareSlope(float y) {
  float reach = 0.032 * uHead.y;
  float low = max(y - reach, -uHead.y);
  float high = min(y + reach, uHead.y);
  float a = headWidth(low);
  float b = headWidth(high);
  return (b * b - a * a) / (high - low);
}

// A taller head is the resting head stretched up and down from the point it
// turns about, so it stays seated on the neck. This maps a point on the
// stretched head back to the resting one.
vec3 unstretch(vec3 p) {
  return vec3(p.x, uHead.z + (p.y - uHead.z) / uTall, p.z);
}

// The head seen from the front is exactly its outline. Each level slice is an
// oval of the outline's width.
float headDistance(vec3 p) {
  p = unstretch(p);
  float y = clamp(p.y, -uHead.y, uHead.y);
  float w = headWidth(y);
  float lean = headSquareSlope(y);
  vec2 depth = depthAt(y);
  // Widening stretches each slice sideways only. Its depth stays as it was.
  float r = length(vec2(p.x / uWide.x, (p.z - depth.y) / depth.x));
  float d = (r * r - w * w) / max(sqrt(4.0 * r * r + lean * lean), 1e-4) * min(min(depth.x, uWide.x), min(uTall, 1.0));
  float past = abs(p.y) - uHead.y;
  return past > 0.0 ? length(vec2(max(d, 0.0), past)) : d;
}

// Which way the surface faces, worked out from the slice's oval and the slope
// of the width. Differencing headDistance would difference that slope a second
// time and every bump in a drawn outline would show in the shading.
vec3 headNormal(vec3 p) {
  p = unstretch(p);
  float y = clamp(p.y, -uHead.y, uHead.y);
  vec2 depth = depthAt(y);
  vec2 q = vec2(p.x / uWide.x, (p.z - depth.y) / depth.x);
  float reach = 0.054 * uHead.y;
  vec2 above = depthAt(y + reach);
  vec2 below = depthAt(y - reach);
  float drift = ((p.z - above.y) / above.x - (p.z - below.y) / below.x) / (2.0 * reach);
  return normalize(vec3(2.0 * q.x / uWide.x, (2.0 * q.y * drift - headSquareSlope(y)) / uTall, 2.0 * q.y / depth.x));
}

// Set once a pixel in main(): a bulge that travels up through the head as the
// body arrives in it, and the height it has reached.
float gSwell;
float gSwellAt;

// What grows out of the head. Each is a tapered stroke from a root inside the
// head to a tip, drawn flat behind the head and measured once a pixel.
// sprouts.ts moves them. Returns the distance to the nearest in units, and how
// far along it the pixel is from root to tip.
vec2 sproutDistance(vec2 q, vec2 centre, vec2 frame) {
  float d = 1.0;
  float along = 0.0;
  float k = uBlobs.y;
  for (int i = 0; i < BLOBS; i++) {
    vec2 pa = q - uBlob[i].xy;
    vec2 ba = uBlob[i].zw - uBlob[i].xy;
    // When a spring overshoots, ease the tip into the last tenth of the portrait.
    if (uFace > 0.5) {
      vec2 tip = uBlob[i].zw + centre;
      vec2 past = max(abs(tip) + uBlobFat[i].y - 0.9 * frame, vec2(0.0));
      ba -= sign(tip) * past * past / (past + 0.05 * frame);
    }
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-7), 0.0, 1.0);
    float one = length(pa - ba * h) - mix(uBlobFat[i].x, uBlobFat[i].y, h);
    // Neighbours run together like drops.
    float w = clamp(0.5 + 0.5 * (d - one) / k, 0.0, 1.0);
    along = mix(along, h, w);
    d = mix(d, one, w) - k * w * (1.0 - w);
  }
  return vec2(d, along);
}

// The head on its way to becoming the ball. Each is measured in its own frame and the two are blended.
float figureDistance(vec3 local) {
  float d = gShape <= 0.0 ? headDistance(local)
    : gShape >= 1.0 ? ballDistance(gSpin * local)
    : mix(headDistance(local), ballDistance(gSpin * local), gShape);
  if (gSwell <= 0.0) return d;
  float off = (local.y - gSwellAt) / (0.48 * uHead.y);
  return d - gSwell * exp(-off * off);
}

float roundBox(vec2 p, vec2 half_, float radius) {
  vec2 q = abs(p) - half_ + radius;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

// The neck and shoulders, from the body's widths. The neck carries on up
// behind the head, so no gap opens under the jaw.
// The neck ends in a round cap centred at the height given, the point the head
// turns about. That point is deep inside the head, further from its surface
// than the cap is wide, so the head covers the neck's end at every turn.
float bodyDistance(vec2 p, float top) {
  float past = p.y - top;
  if (past > 0.0) return length(vec2(p.x, past)) - bodyWidth(top);
  float w = bodyWidth(p.y);
  float slope = (bodyWidth(p.y + 0.004) - bodyWidth(p.y - 0.004)) / 0.008;
  return (abs(p.x) - w) / sqrt(1.0 + slope * slope);
}

// Where a point of the figure is for the waves: the whole figure bent round as
// if it were part of a ball, so one wave runs through the body and the head.
vec3 waveAt(vec2 fig) {
  return normalize(vec3(fig.x * 1.7, (fig.y - uBody.x + 0.05) * 2.3, 0.5));
}

// One eye. Returns the solid core in x and the glow round it in y.
// side is -1 for the left eye and 1 for the right. An open eye is the head's
// own eye, an oval or a pill, turned about its middle and cut flat by
// a lid above and a lid below when the feeling brings them in. A shut one is a
// level dash.
vec2 eye(vec2 at, float side, float open, float aa) {
  // With an uneven pair the right eye grows and the left shrinks a little.
  vec2 own = uEye.zw * uEyeSize * (1.0 + uEyeForm.w * (side > 0.0 ? 1.0 : -0.4));
  // One length for the eye's size whatever its shape.
  float mean = sqrt(own.x * own.y);
  float lean = -side * uEyeForm.z * open;
  float c = cos(lean), s = sin(lean);
  at = mat2(c, s, -s, c) * at;
  vec2 half_ = vec2(mix(max(own.x, 1.2 * mean), own.x * uEyeForm.x, open), mix(0.16 * mean, own.y * uEyeForm.y, open));
  float box = roundBox(at, half_, min(half_.x, half_.y));
  float oval = (length(at / half_) - 1.0) * min(half_.x, half_.y);
  float awake = smoothstep(0.2, 0.8, open);
  float d = mix(box, mix(oval, box, uPill), awake);
  // The lids, measured on the eye's own size. out_ runs from -1 at the inner corner to 1 at the outer.
  float out_ = side * at.x / own.x;
  float rise = own.y / 1.22;
  float upper = at.y - rise * (mix(2.0, uLids.x, awake) + uLids.y * out_);
  float lower = rise * (uLids.w * out_ - mix(2.0, uLids.z, awake)) - at.y;
  float blend = 0.25 * min(own.x, rise);
  d = smax(smax(d, upper, blend), lower, blend);
  return vec2(1.0 - smoothstep(-aa, aa, d), exp(-max(d, 0.0) / (0.6 * mean)));
}

vec4 bodyLayer(vec2 p, vec3 headAt, vec3 pivot, float soft, float needles, float px) {
  if (uFace > 0.5) return vec4(0.0);
  float top = uBody.x;
  float rise = smoothstep(0.0, 0.62, uBall);
  // The flat body. The neck bends from the shoulders to the point the head
  // turns about, which moves as the head pushes out towards what it looks at.
  vec2 bp = p;
  bp.x -= uSway * smoothstep(top - 0.58, top - 0.13, p.y);
  vec2 nape = pivot.xy + headAt.xy;
  float bend = top - 0.19;
  float up = clamp((p.y - bend) / (nape.y - bend), 0.0, 1.0);
  bp.x -= (nape.x - uSway) * up * up * (3.0 - 2.0 * up);
  bp.y -= uBreath * 0.004 * smoothstep(top - 0.03, top - 0.33, p.y);
  // The shoulders drop or hunch, from just inside the neck's width out to the body's widest. The neck stays where it is.
  bp.y += uSag * smoothstep(0.7 * uBody.z, max(0.85 * uBody.w, uBody.z + 0.05), abs(bp.x));
  // The body's top stays below the point the head turns about. A head that sinks further pushes the body down with it, so the neck's cap never takes a shoulder's width.
  bp.y += max(top - nape.y, 0.0);
  float capY = max(nape.y, top);
  float bd = bodyDistance(bp, capY);
  // Where the body's colour is read. It runs upwards as the body does.
  vec2 cp = bp;
  // How far the rim that gathers the body starts from the head: past the bottom of the bust.
  float reach0 = 0.57 - top;
  if (rise > 0.0) {
    // What is left of the body lies inside a rim that closes in on the head
    // from below, so the base lifts first. The rim wobbles as it comes.
    vec2 off = p - headAt.xy;
    float away = length(off);
    float round_ = atan(off.x, -off.y);
    float reach = mix(reach0, 0.0, rise);
    float rim = reach * (1.0 + smoothstep(0.0, 0.2, rise) * (0.07 * sin(3.0 * round_ + 9.0 * uBall) + 0.04 * sin(5.0 * round_ - 14.0 * uBall + 1.0)));
    // The shoulders draw in towards the neck as the body runs up it.
    float slim = mix(1.0, 0.5, smoothstep(0.15, 0.9, rise));
    cp = vec2(bp.x / slim, bp.y - 0.3 * rise);
    bd = bodyDistance(vec2(bp.x / slim, bp.y), capY) * slim;
    // Joined softly, so there is no corner where the rim meets the sides.
    bd = smax(bd, away - rim, 0.07);
    // A bead hangs where the rim is lowest and rides up with it.
    float fat = 0.08 * sin(3.1416 * smoothstep(0.1, 1.0, rise));
    if (fat > 0.0) bd = smin(bd, length(off - vec2(0.04 * sin(7.0 * uBall), fat - reach)) - fat, 0.06);
  }
  // The soft edge lies inside the outline, so the figure fades out by the line.
  float bodyAlpha = 1.0 - smoothstep(-soft, soft * 0.25, bd);
  // The bust fades out at the bottom. The fade goes as the rim comes up through it, and the rim is its bottom edge from then on.
  float fade = smoothstep(top - 0.45, top - 0.23, p.y);
  bodyAlpha *= mix(fade, 1.0, 1.0 - smoothstep(reach0 - 0.32, reach0 - 0.08, mix(reach0, 0.0, rise))) * (1.0 - smoothstep(0.85, 1.0, rise));
  // The body's colours are pushed along the way the feeling flows and round its middle.
  {
    vec2 middle = vec2(0.0, top - 0.23);
    float twist = uFlow.z * 0.5 * sin(uFlowed.z * 1.7 - 5.0 * length(cp - middle));
    cp += 0.07 * vec2(
      uFlow.x * sin(7.0 * cp.x - 3.0 * uFlowed.x + 3.0 * cp.y) - twist * (cp.y - middle.y),
      uFlow.y * sin(7.0 * cp.y - 3.0 * uFlowed.y + 3.0 * cp.x) + twist * cp.x);
  }
  vec3 bodyColor = bodyColour(cp);
  // The ball's fine spikes, on the body too. The body is flat, so they are
  // drawn flat: a lattice of pale dots across it, and spikes along its outline
  // that stand out square to it. The same waves lift them.
  float fur = uFur * (1.0 - smoothstep(0.0, 0.25, rise));
  if (fur > 0.0 && bd < fur + 2.0 * px) {
    float pitch = uSpike.x * uBallR;
    vec3 round_ = waveAt(p);
    if (needles > 0.0 && bd > -min(soft, 0.0025)) {
      const float e = 0.003;
      vec2 out_ = normalize(vec2(
        bodyDistance(bp + vec2(e, 0.0), capY) - bodyDistance(bp - vec2(e, 0.0), capY),
        bodyDistance(bp + vec2(0.0, e), capY) - bodyDistance(bp - vec2(0.0, e), capY)) + 1e-6);
      float along = dot(bp, vec2(-out_.y, out_.x)) / pitch;
      float nearest_ = floor(along + 0.5);
      float tall = fur * furLift(round_, hash2(vec2(nearest_, floor(bp.y * 9.0) + 40.0)));
      float gap = spikeGap(abs(along - nearest_) * pitch, max(bd, 0.0), tall);
      // A spike only a pixel or two tall reads as a rough edge, so it is left out until it is tall enough to read as a point.
      float spike = needles * (1.0 - smoothstep(0.0, 1.2 * px, gap)) * fade * smoothstep(2.0 * px, 5.0 * px, tall);
      bodyColor = mix(bodyColor, vec3(1.0), 0.6 * spike * clamp(bd / max(fur, 1e-4), 0.0, 1.0));
      bodyAlpha = max(bodyAlpha, spike);
    }
    if (bd < 0.0) {
      vec2 q = bp / pitch;
      float row = floor(q.y / 0.866 + 0.5);
      q.x -= 0.5 * mod(row, 2.0);
      vec2 middle = vec2(floor(q.x + 0.5), row);
      float off = length(vec2(q.x - middle.x, q.y - row * 0.866)) / (0.5 * SPIKE_FILL);
      float lift = furLift(round_, hash2(middle + 23.0));
      bodyColor = mix(bodyColor, vec3(1.0), 0.6 * uShow.x * (fur / max(uFur, 1e-4)) * lift * max(1.0 - off, 0.0) * smoothstep(0.0, -2.0 * pitch, bd));
    }
  }
  return vec4(bodyColor * bodyAlpha, bodyAlpha);
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uUnit - vec2(0.0, uLift);
  // A close portrait leans in about its centre. The bust leans in about the neck.
  vec2 root = uFace > 0.5 ? vec2(0.0) : vec2(0.0, uBody.x - 0.13);
  float zoom = uFace > 0.5 ? mix(1.0, uZoom, 0.25) : uZoom;
  p = (p - root) / zoom + root;
  float px = 1.0 / (uUnit * zoom);
  // The fade grows faster than the setting, so its top end is a wide haze. At 0.5 it is 0.0025 units.
  float soft = 0.0025 * pow(2.0 * uSoft, 1.5);
  // The fine spikes along the outline are hard-edged. They thin away as the edge is made softer, or they would fill the fade in.
  float needles = 1.0 - smoothstep(0.0025, 0.012, soft);
  // How far past 0.5 the edge has been softened, 0 to 1.
  float hazy = smoothstep(0.0025, 0.037, soft);

  mat3 turn = turnMatrix(uTurn);
  // Gathering into the ball. The base of the body lifts first and the body
  // runs up into the head. The head swells as it arrives, then rounds off into
  // the ball where it is. The spikes come out last.
  // The jaw fills out once the body has gone in, so the blend into the ball has no point at the bottom.
  gChin = clamp(mix(uChin, 1.0, smoothstep(0.56, 0.76, uBall)), 0.0, 1.0);
  gShape = smoothstep(0.48, 0.9, uBall);
  gSpin = spinMatrix(uSpin);
  gGrow = smoothstep(0.9, 1.0, uBall);
  // Only the bust has a body to gather into the head.
  gSwell = uFace > 0.5 ? 0.0 : 0.23 * uHead.x * smoothstep(0.36, 0.56, uBall) * (1.0 - smoothstep(0.6, 0.88, uBall));
  gSwellAt = uHead.y * mix(-1.07, 0.75, smoothstep(0.36, 0.8, uBall));
  // The eyes shrink to fit the ball's face and sit near its middle.
  float eyeScale = mix(1.0, uBallEye.x, gShape);
  float eyeY = mix(uHead.z + (uEye.y - uHead.z) * uTall, uBallEye.y, gShape);
  vec2 eyeLeft = uGaze + vec2(-uEye.x * uWide.x, eyeY);
  vec2 eyeRight = uGaze + vec2(uEye.x * uWide.x, eyeY);
  gEyeLeft = eyeLeft * eyeScale;
  gEyeRight = eyeRight * eyeScale;
  gEyeClear = (1.1 * max(uEye.z * uEyeForm.x, uEye.w * uEyeForm.y) * uEyeSize + 0.012) * eyeScale;
  vec3 headAt = mix(vec3(uSway + uReach.x, uReach.y, 0.0), vec3(BALL_AT, 0.0), smoothstep(0.0, 0.9, uBall));
  // The ball bobs with its jiggle.
  headAt.y += 0.022 * uWobble * gShape;
  // The head turns about a point low in the skull. The ball turns about its own middle.
  vec3 pivot = vec3(0.0, uHead.z, 0.0) * (1.0 - gShape);

  // In a portrait the camera follows the middle of the turning head.
  if (uFace > 0.5) headAt.xy = (pivot * turn - pivot).xy;
  vec4 body = bodyLayer(p, headAt, pivot, soft, needles, px);
  vec3 paint = body.rgb;
  float bodyAlpha = body.a;
  float alpha = bodyAlpha;

  // The head.
  // Each step is at least STRIDE long, so a ray that skims the head still gets
  // past it within the loop and its closest pass is measured, which is what
  // draws the soft edge.
  const float START = 0.38;
  const float STRIDE = 0.008;
  // The solid head stops this far inside its outline and fades out by the line.
  float EDGE = min(soft * 0.6, 0.004);
  vec3 ro = vec3(p - headAt.xy, START);
  float t = 0.0;
  float nearest = 1.0;
  bool hit = false;
  vec3 local = vec3(0.0);
  vec3 closest = vec3(0.0);
  float headAlpha = 0.0;
  // How much of its own light a spike gives off at this pixel, 0 to 1.
  float lifted = 0.0;
  // How far the pixel is from what grows out of the head, and how far along it.
  vec2 sprout = vec2(1.0, 0.0);
  // The head's size on screen, as one length.
  float headR = sqrt(uHead.x * uHead.y);
  // Nothing of the head reaches a pixel this far from it, so the walk is skipped there.
  float headReach = 1.2 * length(vec2(uHead.x * max(uWide.x, 1.04 * uHead.w), uHead.y * max(uTall, 1.0))) + 0.4 * abs(uHead.z) + uFur + 0.04;
  bool nearHead = dot(ro.xy, ro.xy) < headReach * headReach;
  // What grows out of the head can reach further than the head's own walk is run for.
  if (uBlobs.x > 0.0 && dot(ro.xy, ro.xy) < (headReach + 0.3) * (headReach + 0.3)) {
    sprout = sproutDistance(ro.xy, headAt.xy + vec2(0.0, uLift / zoom), 0.5 * uRes * px);
  }
  if (gShape >= 1.0) {
    // The finished ball, spikes and all.
    vec3 foot;
    vec3 found = ballWalk(gSpin * (turn * ro), gSpin * (turn * vec3(0.0, 0.0, -1.0)), max(EDGE, 1.2 * px), foot);
    headAlpha = found.x;
    hit = found.x >= 1.0;
    // A risen spike glows along its whole length, most at its point.
    lifted = uShow.y * (0.3 * found.z + 0.7 * found.y);
    // Its colour is that of the ball under it, so a spike is made of the same stuff.
    local = foot * gSpin;
  } else if (nearHead) {
    for (int i = 0; i < 160; i++) {
      local = turn * (ro - vec3(0.0, 0.0, t) - pivot) + pivot;
      float d = figureDistance(local) + EDGE;
      if (d < nearest) { nearest = d; closest = local; }
      if (d < 0.0004) { hit = true; break; }
      t += max(d * 0.6, STRIDE);
      if (t > 2.0 * START) break;
    }
    // A long step can land inside the head. Walk back out to the surface.
    if (hit) {
      for (int i = 0; i < 3; i++) {
        t += figureDistance(local) + EDGE;
        local = turn * (ro - vec3(0.0, 0.0, t) - pivot) + pivot;
      }
    }
    // A ray that misses takes its colour from where it passed closest to the head.
    if (!hit) local = closest;
    headAlpha = hit ? 1.0 : 1.0 - smoothstep(0.0, EDGE, nearest);
    // The fine spikes on the head. Seen end on they are pale dots. Past the
    // outline they stand out from the point the ray passed closest to.
    float fur = uFur * (1.0 - smoothstep(0.0, 0.25, uBall));
    if (fur > 0.0 && (hit || nearest < fur + EDGE + 2.0 * px)) {
      vec3 dir = normalize(unstretch(local) + 1e-5);
      vec4 near = spikeNear(dir);
      float across = length(dir - near.xyz) / (0.5 * SPIKE_FILL * uSpike.x);
      vec3 where = waveAt(p);
      float lift = furLift(where, near.w);
      // None over the eyes.
      lift *= hit ? smoothstep(1.0, 1.7, min(length(local.xy - eyeLeft), length(local.xy - eyeRight)) / gEyeClear) : 1.0;
      if (hit) {
        lifted = uShow.x * (fur / max(uFur, 1e-4)) * lift * max(1.0 - across, 0.0);
      } else {
        // Along the outline the spikes are counted round the head's middle, so each one is a clean needle pointing outwards.
        float pitch = uSpike.x * uBallR;
        float round_ = atan(ro.x, ro.y) * headR / pitch;
        float one = floor(round_ + 0.5);
        float above = max(nearest - EDGE, 0.0);
        float tall = fur * furLift(where, hash2(vec2(one, 77.0)));
        float gap = spikeGap(abs(round_ - one) * pitch * length(ro.xy) / headR, above, tall);
        // None where the neck is behind, and none round a sprout.
        float spike = needles * (1.0 - smoothstep(0.0, 1.2 * px, gap)) * (1.0 - bodyAlpha) * smoothstep(2.0 * px, 5.0 * px, tall);
        spike *= smoothstep(0.0, 0.008, sprout.x);
        if (spike > headAlpha) {
          headAlpha = spike;
          lifted = clamp(above / fur, 0.0, 1.0);
        }
      }
    }
  }
  // What grows out of the head lies behind it and over the body. It runs softly into the head's outline.
  float joined = hit ? sprout.x : smin(sprout.x, nearest - EDGE, uBlobs.y + 0.004);
  float edge = max(EDGE, 1.2 * px);
  float sproutAlpha = uBlobs.x * (1.0 - smoothstep(-edge, 0.0, joined));
  // The head's half sizes, for placing colour.
  vec3 headHalf = vec3(uHead.x, uHead.y, 1.16 * uHead.x);
  if (sproutAlpha > 0.0) {
    // One flat tone of the head's colour where it stands, paler towards its tip.
    vec3 at = turn * (vec3(ro.xy, 0.0) - pivot) + pivot;
    vec3 tone = mix(headColour(unstretch(at) / headHalf, 0.0), vec3(1.0), 0.25 * sprout.y);
    paint = tone * sproutAlpha + paint * (1.0 - sproutAlpha);
    alpha = sproutAlpha + alpha * (1.0 - sproutAlpha);
  }
  if (headAlpha > 0.0) {
    // The ball's own frame, which spins. Its colours and eyes ride on it.
    vec3 spun = gSpin * local;
    vec3 share = mix(unstretch(local), spun, gShape) / headHalf;
    // The smooth facing sets the rim and the colour. The bumps are lit separately.
    vec3 normal = normalize(mix(headNormal(local), normalize(local + 1e-5), gShape));
    float facing = clamp((normal * turn).z, 0.0, 1.0);
    float rim = hit ? 1.0 - facing : 1.0;
    // The head hides the body behind it completely, even where its own edge pales.
    float cover = headAlpha;

    // Near a sprout the head keeps its full colour, so the two read as one piece.
    float rooted = uBlobs.x * (1.0 - smoothstep(0.0, 0.03, sprout.x));
    vec3 headColor = headColour(share, rim * (1.0 - rooted));
    // The crown pales towards its outline.
    headAlpha *= 1.0 - 0.45 * (1.0 - rooted) * rim * rim * smoothstep(-0.5, 0.5, share.y);
    // A softer edge fades the whole head out towards its outline, and lets what is behind show through the fade.
    headAlpha *= 1.0 - hazy * (1.0 - rooted) * pow(rim, mix(4.0, 1.3, hazy));
    cover = mix(cover, headAlpha, hazy);

    // No lamp falls on the ball. A spike gives off more of its own light the higher it stands.
    headColor = mix(headColor, vec3(1.0), 0.6 * lifted);
    if (hit && (gSpin * normal).z > 0.0) {
      float aa = 1.5 * px / eyeScale;
      vec2 left = eye(spun.xy / eyeScale - eyeLeft, -1.0, uOpen.x, aa);
      vec2 right = eye(spun.xy / eyeScale - eyeRight, 1.0, uOpen.y, aa);
      float glow = max(left.y, right.y) * uGlow * facing;
      float core = max(left.x, right.x);
      headColor = mix(headColor, vec3(1.0), clamp(glow * 0.75, 0.0, 1.0));
      headColor = mix(headColor, vec3(1.0), core);
      headAlpha = max(headAlpha, core);
    }
    paint = headColor * headAlpha + paint * (1.0 - cover);
    alpha = headAlpha + alpha * (1.0 - cover);
  }

  gl_FragColor = vec4(paint, alpha);
}
`;function _r(e,t,n){let r=e.createShader(t);if(!r)throw Error(`Could not create shader`);if(e.shaderSource(r,n),e.compileShader(r),!e.getShaderParameter(r,e.COMPILE_STATUS))throw Error(e.getShaderInfoLog(r)??`Shader compile failed`);return r}function vr(e){let t=e.createProgram();if(!t)throw Error(`Could not create program`);if(e.attachShader(t,_r(e,e.VERTEX_SHADER,hr)),e.attachShader(t,_r(e,e.FRAGMENT_SHADER,gr)),e.linkProgram(t),!e.getProgramParameter(t,e.LINK_STATUS))throw Error(e.getProgramInfoLog(t)??`Program link failed`);e.useProgram(t);let n=e.createBuffer();e.bindBuffer(e.ARRAY_BUFFER,n),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),e.STATIC_DRAW);let r=e.getAttribLocation(t,`aPos`);e.enableVertexAttribArray(r),e.vertexAttribPointer(r,2,e.FLOAT,!1,0,0);let i=new Map,a=n=>(i.has(n)||i.set(n,e.getUniformLocation(t,n)),i.get(n)??null),o=new Map;return{set(t,n,r,i,o){let s=a(t);r===void 0?e.uniform1f(s,n):i===void 0?e.uniform2f(s,n,r):o===void 0?e.uniform3f(s,n,r,i):e.uniform4f(s,n,r,i,o)},table(t,n,r,i,s){e.activeTexture(e.TEXTURE0+n),o.has(n)||(o.set(n,e.createTexture()),e.bindTexture(e.TEXTURE_2D,o.get(n)??null),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.uniform1i(a(t),n)),e.bindTexture(e.TEXTURE_2D,o.get(n)??null),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,r,i,0,e.RGBA,e.UNSIGNED_BYTE,s)},setList(t,n,r){let i=a(t);n===2?e.uniform2fv(i,r):n===3?e.uniform3fv(i,r):e.uniform4fv(i,r)}}}var yr={calm:{pleasure:.7,arousal:-1,dominance:.4},warm:{pleasure:.5,arousal:0,dominance:.25},curious:{pleasure:1,arousal:1,dominance:-1},unsure:{pleasure:-.25,arousal:.25,dominance:-.5},delighted:{pleasure:1,arousal:1,dominance:1},startled:{pleasure:-1,arousal:1,dominance:-1},angry:{pleasure:-1,arousal:1,dominance:1},deflated:{pleasure:-1,arousal:-1,dominance:-1},docile:{pleasure:1,arousal:-1,dominance:-1},disdainful:{pleasure:-1,arousal:-1,dominance:1},neutral:{pleasure:0,arousal:0,dominance:0}},br=4,xr=1e-4,Sr=(e,t)=>Math.hypot(e.pleasure-t.pleasure,e.arousal-t.arousal,e.dominance-t.dominance),Cr=e=>Math.min(1,Math.max(-1,e)),wr=e=>({pleasure:Cr(e.pleasure),arousal:Cr(e.arousal),dominance:Cr(e.dominance)});function Tr(e){let t={},n=I.find(t=>Sr(e,yr[t])<xr),r=0;for(let i of I)t[i]=n?+(i===n):1/Sr(e,yr[i])**+br,r+=t[i];for(let e of I)t[e]/=r;return t}var Er=[`sproutAt`,`sproutSpread`,`sproutTall`,`sproutFat`,`sproutBud`,`sproutBeat`,`sproutDroop`,`sproutCount`,`sproutUp`,`sproutJolt`];function Dr(e,t){if(!t)return e;let n={...e};for(let r of I)t[r]&&(n[r]={...e[r],...t[r]});return n}function Or(e,t,n=V){let r=Tr(e),i=n[I[0]];for(let e of Object.keys(i)){let a=i[e];if(typeof a==`number`){let i=0;for(let t of I)i+=r[t]*n[t][e];t[e]=i}else{let i=t[e];for(let t=0;t<a.length;t++){let a=0;for(let i of I)a+=r[i]*n[i][e][t];i[t]=a}}}let a=0,o=null;for(let e of I){let t=r[e]*n[e].sprout;t>a&&(a=t,o=n[e])}if(o)for(let e of Er)t[e]=o[e];return t}function kr(e){if(typeof e!=`string`)return wr(e);let t=yr[e];if(!t)throw Error(`visi: no feeling named "${e}"`);return{...t}}var Ar=(e,t,n)=>Math.min(n,Math.max(t,e)),jr=1/120;function Mr({width:e,height:t}){return Math.min(t*k.height,e*k.width)}function Nr(e,t){return{x:e.width/2,y:e.height/2-t*Mr(e)}}function Pr(e,t,n){if(!e)return null;let r=Nr(t,n),i=Math.max(1,t.width,t.height)/2;return{x:Ar((e.x-r.x)/i,-1,1),y:Ar((r.y-e.y)/i,-1,1)}}function Fr(e,t,n){let r=Nr(t,n),i=e.x-r.x,a=r.y-e.y,o=Math.max(t.width/2,t.height/2,Math.abs(i),Math.abs(a),1);return{x:i/o,y:a/o}}function Ir(e,t,n,r){return t+(e-t)*Math.exp(-n*r)}function Lr(e,t,n,{hz:r,damping:i},a,o){let s=2*Math.PI*r*a,c=t+(s*s*(n-e)-2*i*s*t)*o;return[e+c*o,c]}function Rr(e,t,n,r,i,a){[e.x,t.x]=Lr(e.x,t.x,n.x,r,i,a),[e.y,t.y]=Lr(e.y,t.y,n.y,r,i,a)}function zr(){return{seen:null,drift:{x:0,y:0},interest:0,focus:{x:0,y:0},head:{x:0,y:0},headSpeed:{x:0,y:0},gaze:{x:0,y:0},gazeSpeed:{x:0,y:0},body:{x:0,y:0},bodySpeed:{x:0,y:0},tilt:0,openLeft:1,openRight:1}}function Br(e,t,n,r,i,a,o){let s=t&&e.seen?{x:(t.x-e.seen.x)/a,y:(t.y-e.seen.y)/a}:{x:0,y:0};e.drift.x=Ir(e.drift.x,s.x,a,18),e.drift.y=Ir(e.drift.y,s.y,a,18),e.seen=t?{...t}:null;let c=Math.min(Math.hypot(e.drift.x,e.drift.y),3),l=t||o?n.rest:0;e.interest+=(n.notice*c*(1-e.interest)-n.bore*(e.interest-l))*a,e.interest=Ar(e.interest,0,1);let u=Ar(e.interest/.3,0,1),d=o??(t?{x:(t.x+e.drift.x*n.lead)*u,y:(t.y+e.drift.y*n.lead)*u}:{x:0,y:0}),f=n.focusRate*i*(o?2:.2+e.interest);e.focus.x=Ir(e.focus.x,Ar(d.x,-1.2,1.2),a,f),e.focus.y=Ir(e.focus.y,Ar(d.y,-1.2,1.2),a,f),Rr(e.head,e.headSpeed,{x:e.focus.x*n.head.gain,y:e.focus.y*n.head.gain},n.head,i,a),Rr(e.body,e.bodySpeed,{x:e.focus.x*n.body.gain,y:e.focus.y*n.body.gain},n.body,i,a);let p={x:Ar((e.focus.x-e.head.x)*2.2,-1,1),y:Ar((e.focus.y-e.head.y)*2.2,-1,1)};Rr(e.gaze,e.gazeSpeed,p,n.eyes,i,a),e.tilt=Ir(e.tilt,n.tilt*e.interest*Ar(e.focus.x*3,-1,1),a,3*i),e.openLeft=Ir(e.openLeft,r[0],a,r[0]<e.openLeft?fe.shut:fe.open),e.openRight=Ir(e.openRight,r[1],a,r[1]<e.openRight?fe.shut:fe.open)}function Vr(e,t,n,r,i,a,o=null){if(a<=0)return;let s=Math.max(1,Math.ceil(a/jr));for(let c=0;c<s;c++)Br(e,o?null:t,n,r,i,a/s,o)}function Hr(e,t,n=Math.random){return{next:e+t[0]+n()*(t[1]-t[0]),until:0}}function Ur(e,t,n){e.until=t+de,e.next=Math.max(e.next,t+n[0])}function Wr(e,t,n,r=Math.random){return e.next-t>n[1]&&(e.next=Hr(t,n,r).next),t>=e.next&&(e.until=t+de,e.next=Hr(t,n,r).next),t<e.until}var Gr=.35,Kr=.5,qr=[`turn`,`tint`,`feelings`],Jr=/^#([0-9a-f]{3}|[0-9a-f]{6})$/i,Yr=e=>typeof e==`string`?`"${e}"`:String(e);function Xr(e,t){if(typeof e!=`string`||!Jr.test(e))throw Error(`visi: ${t} is ${Yr(e)}. It must be a hex colour such as "#3b6cff"`);let n=e.length===4?[...e.slice(1)].map(e=>e+e).join(``):e.slice(1),r=e=>parseInt(n.slice(e,e+2),16)/255;return[r(0),r(2),r(4)]}var Zr=(e,t,n)=>[e[0]+(t[0]-e[0])*n,e[1]+(t[1]-e[1])*n,e[2]+(t[2]-e[2])*n];function Qr(e,t){let n=Math.min(1,Math.max(0,t))*(e.length-1),r=Math.floor(n);return Zr(e[r],e[Math.min(e.length-1,r+1)],n-r)}function $r(e){if(e===void 0)return V;if(typeof e!=`object`||!e||Array.isArray(e))throw Error(`visi: colours must be an object with any of turn, tint and feelings`);for(let t of Object.keys(e))if(!qr.includes(t))throw Error(`visi: colours has no part named "${t}". Its parts are turn, tint and feelings`);let{turn:t,tint:n,feelings:r}=e;if(t!==void 0&&!(typeof t==`number`&&Number.isFinite(t)))throw Error(`visi: colours.turn is ${Yr(t)}. It must be a number of degrees`);let i=n===void 0?null:Xr(n,`colours.tint`);if(r!==void 0&&(typeof r!=`object`||!r||Array.isArray(r)))throw Error(`visi: colours.feelings must be an object of feelings, each with a list of hex colours`);let a={};for(let[e,t]of Object.entries(r??{})){if(!I.includes(e))throw Error(`visi: colours.feelings has no feeling named "${e}". The feelings are ${I.join(`, `)}`);if(!Array.isArray(t))throw Error(`visi: colours.feelings.${e} is ${Yr(t)}. It must be a list of two or more hex colours`);if(t.length<2)throw Error(`visi: colours.feelings.${e} has ${t.length===1?`1 colour`:`no colours`}. It needs two or more`);a[e]=t.map((t,n)=>Xr(t,`colours.feelings.${e}[${n}]`))}let o=e=>{let n=[];for(let r=0;r<e.length;r+=3){let a=[e[r],e[r+1],e[r+2]];t!==void 0&&(a=Ce(a,t)),i&&(a=Zr(a,i,Gr)),n.push(...a)}return n},s={};for(let e of I){let n=a[e],r=V[e];if(!n&&t===void 0&&!i){s[e]=r;continue}let c=n?A.flatMap((e,t)=>Qr(n,Kr*t/(A.length-1))):r.ramp,l=n?R(Qr(n,Kr),Qr(n,1.5/2),Qr(n,1)):r.body;s[e]={...r,ramp:o(c),body:o(l)}}return s}var ei=3,ti=2,ni=[`size`,`speed`,`side`,`lead`],ri=new WeakMap,ii=e=>ri.get(e),ai=e=>Math.min(1,Math.max(0,e));function oi(e,t){if(e.figure!==void 0&&!(e.figure in An))throw Error(`visi: no figure named "${e.figure}"`);let n=e.figure===void 0?void 0:An[e.figure],r=e.head??n?.head??t?.head,i=e.body??n?.body??t?.body;if(r===void 0||i===void 0)throw Error(`visi: createVisi needs a figure, or a head and a body`);if(!(r in gn))throw Error(`visi: no head named "${r}"`);if(!(i in bn))throw Error(`visi: no body named "${i}"`);if(!kn(r,i))throw Error(`visi: ${si(r,i)}`);return{head:r,body:i}}var si=(e,t)=>`the ${e} head cannot sit on the ${t} body: its neck is too wide to end inside that head`,ci=(e,t)=>typeof t==`string`&&Object.prototype.hasOwnProperty.call(e,t),$=e=>typeof e==`string`?`"${e}"`:String(e),li=[`feeling`,`hold`,`activity`,`spikiness`,`figure`,`head`,`body`,`restingMood`,`form`];function ui(e,t){if(typeof e!=`object`||!e||Array.isArray(e))throw Error(`visi: ${t} must be an object`);let n=e=>Error(`visi: in ${t}, ${e}`),r=e;for(let e of Object.keys(r))if(!li.includes(e))throw n(`there is no part named "${e}"`);let i=(e,t)=>{if(typeof t==`string`){if(!ci(yr,t))throw n(`no feeling named "${t}"`);return}let r=t;if(!(typeof r==`object`&&r&&[r.pleasure,r.arousal,r.dominance].every(e=>typeof e==`number`&&Number.isFinite(e))))throw n(`${e} must be a feeling's name or a point in pleasure, arousal and dominance`);if(r.until!==void 0&&r.until!==null&&!(typeof r.until==`number`&&Number.isFinite(r.until)))throw n(`${e}.until is ${$(r.until)}. It must be a time in milliseconds or null`)};r.feeling!==void 0&&r.feeling!==null&&i(`feeling`,r.feeling),r.restingMood!==void 0&&i(`restingMood`,r.restingMood);let{hold:a,activity:o,spikiness:s,form:c,figure:l,head:u,body:d}=r;if(a!==void 0){if(!(typeof a==`number`&&Number.isFinite(a)&&a>=0))throw n(`hold is ${$(a)}. It must be a number of seconds, 0 or more`);if(r.feeling===void 0||r.feeling===null)throw n(`hold needs a feeling to hold`)}if(o!==void 0&&!vt.includes(o))throw n(`no activity named ${$(o)}`);if(s!==void 0&&!(typeof s==`number`&&Number.isFinite(s)))throw n(`spikiness is ${$(s)}. It must be a number`);if(c!==void 0&&c!==`figure`&&c!==`ball`)throw n(`no form named ${$(c)}`);if(l!==void 0&&!ci(An,l))throw n(`no figure named ${$(l)}`);if(u!==void 0&&!ci(gn,u))throw n(`no head named ${$(u)}`);if(d!==void 0&&!ci(bn,d))throw n(`no body named ${$(d)}`);let f=l===void 0?void 0:An[l],p={head:u??f?.head,body:d??f?.body};if(p.head!==void 0&&p.body!==void 0&&!kn(p.head,p.body))throw n(si(p.head,p.body))}function di(e){return kr(e??`neutral`)}function fi(e){let t=oi(e??{}),n=e.ballWhileWorking??!0,r=$r(e.colours),i={};if(e.presets!==void 0){if(e.presets===null||typeof e.presets!=`object`||Array.isArray(e.presets))throw Error(`visi: presets must be an object of presets by name`);for(let[t,n]of Object.entries(e.presets))ui(n,`preset "${t}"`),i[t]={...n}}let a={head:t.head,body:t.body,restingMood:di(e?.restingMood),feeling:null,activity:`idle`,form:`figure`,spikiness:ai(e.spikiness??.3)},o=new Set,s=null,c={voice:null,over:G.over,settleAt:null,turn:0,asked:new Set},l=(e,t=G.over,n=!1)=>{e.activity!==void 0&&e.activity!==a.activity&&(c.voice=null,c.turn++),(e.feeling!==void 0||e.restingMood!==void 0&&a.feeling===null)&&(c.over=t,c.settleAt=n&&e.feeling?Date.now()+t*1e3:null),a={...a,...e};for(let e of o)e()},u=null,d=e=>(u&&clearTimeout(u),u=null,n?e===`working`?(a.form!==`ball`&&(u=setTimeout(()=>{u=null,l({form:`ball`})},P*1e3)),{activity:e}):{activity:e,form:a.activity===`working`?`figure`:a.form}:{activity:e}),f=e=>{e!==a.activity&&l(d(e))},p=(e,t)=>(s&&clearTimeout(s),s=null,e===null?{feeling:null}:(t!==null&&(s=setTimeout(()=>{s=null,l({feeling:null})},Math.max(0,t-Date.now()))),{feeling:{...kr(e),until:t}})),m={get state(){return a},subscribe(e){return o.add(e),()=>{o.delete(e)}},feel(e,t){let{hold:n,over:r,settleMotion:i}=t??{};if(r!==void 0&&!(typeof r==`number`&&Number.isFinite(r)))throw Error(`visi: in feel(), over is ${$(r)}. It must be a number of seconds`);if(i!==void 0&&typeof i!=`boolean`)throw Error(`visi: in feel(), settleMotion must be true or false`);let a=r===void 0?G.over:Math.min(G.most,Math.max(G.least,r));l(p(e,n===void 0?null:Date.now()+n*1e3),a,i)},setRestingMood(e){l({restingMood:kr(e)})},idle:()=>f(`idle`),listen:()=>f(`listening`),think:()=>f(`thinking`),speak:()=>f(`speaking`),work:()=>f(`working`),accent(e,t){if(e!==void 0&&!Fe.includes(e))throw Error(`visi: no accent named ${$(e)}. The accents are ${Fe.join(`, `)}`);let n=e=>Error(`visi: in accent(), ${e}`);if(t!==void 0&&(typeof t!=`object`||!t||Array.isArray(t)))throw n(`the settings must be an object with any of size, speed, side and lead`);let r=t??{};for(let e of Object.keys(r))if(!ni.includes(e))throw n(`there is no setting named "${e}". The settings are size, speed, side and lead`);let{size:i,speed:o,side:s,lead:l}=r;if(i!==void 0&&!(typeof i==`number`&&Number.isFinite(i)&&i>=0))throw n(`size is ${$(i)}. It must be a number, 0 or more`);if(o!==void 0&&!(typeof o==`number`&&Number.isFinite(o)&&o>0))throw n(`speed is ${$(o)}. It must be a number above 0`);if(s!==void 0&&s!==`left`&&s!==`right`)throw n(`side is ${$(s)}. It must be "left" or "right"`);if(l!==void 0&&!(typeof l==`number`&&Number.isFinite(l)&&l>=0))throw n(`lead is ${$(l)}. It must be a number of seconds, 0 or more`);if(a.form!==`figure`||!Le(a.activity,e))return;let u={which:e??`any`,options:{}};i!==void 0&&(u.options.size=Math.min(ei,i)),o!==void 0&&(u.options.speed=o),s!==void 0&&(u.options.side=s===`left`?-1:1),l!==void 0&&(u.lead=Math.min(ti,l));for(let e of c.asked)e(u)},voice(e){if(e!==null&&!(typeof e==`number`&&Number.isFinite(e)))throw Error(`visi: voice() was given ${$(e)}. It takes a number from 0 to 1, or null`);c.voice=e===null?null:ai(e)},form(e){u&&clearTimeout(u),u=null,l({form:e})},character(e){let{head:t,body:n}=oi(e,a);l({head:t,body:n})},setSpikiness(e){l({spikiness:ai(e)})},load(e){let t;if(typeof e==`string`){if(!ci(i,e))throw Error(`visi: no preset named "${e}"`);t=i[e]}else ui(e,`load()`),t=e;let n=oi(t,a);if(t.restingMood!==void 0&&(n.restingMood=kr(t.restingMood)),t.spikiness!==void 0&&(n.spikiness=ai(t.spikiness)),t.feeling!==void 0){let e=t.feeling!==null&&typeof t.feeling==`object`&&`until`in t.feeling?t.feeling.until??null:null,r=t.hold===void 0?e:Date.now()+t.hold*1e3;Object.assign(n,p(r!==null&&r<=Date.now()&&t.hold===void 0?null:t.feeling,r))}t.form===void 0?t.activity!==void 0&&t.activity!==a.activity&&Object.assign(n,d(t.activity)):(u&&clearTimeout(u),u=null,n.form=t.form,t.activity!==void 0&&(n.activity=t.activity)),l(n)}};return ri.set(m,{followPointer:e.followPointer??!0,feelings:r,live:c}),m}var pi={notice:9,bore:.9,rest:.45,lead:.07,focusRate:22,eyes:{hz:5,damping:.95},head:{hz:2.4,damping:.9,gain:1},body:{hz:1.3,damping:.95,gain:.45},tilt:.1,blinkGap:[1.4,3.6],leanIn:.35},mi=(e,t)=>e.pleasure===t.pleasure&&e.arousal===t.arousal&&e.dominance===t.dominance,hi=e=>e*e*(3-2*e),gi=e=>Math.min(1,Math.max(0,e));function _i(e,t,n,r){if(!e?.isConnected||e.checkVisibility?.({checkVisibilityCSS:!0,checkOpacity:!0})===!1)return null;let i=e.getBoundingClientRect(),a=t.getBoundingClientRect();return!i.width||!i.height||!a.width||!a.height?null:Fr({x:(i.left+i.width/2-a.left)*n.width/a.width,y:(i.top+i.height/2-a.top)*n.height/a.height},n,r)}function vi(e,t){if(t==null)return e;let n=Date.now()-t;if(n<=0)return e;let r=1-.92*hi(gi(n/2e3));return{...e,bounce:e.bounce*r,tremble:e.tremble*r,dart:e.dart*r}}function yi(e,t,n={}){let r=e.getContext(`webgl`,{antialias:!1,premultipliedAlpha:!0});if(!r)throw Error(`visi: WebGL is not available`);let i=vr(r),a=ii(t),o=a?.followPointer??!0,s=a?.feelings??V;if(s.calm.ramp.length!==Xt*3||s.calm.body.length!==Zt*3)throw Error(`visi: a feeling's colours do not match the shader`);r.clearColor(0,0,0,0);let c=n,l=null,u=t=>{let n=e.getBoundingClientRect();l={x:t.clientX-n.left,y:t.clientY-n.top}},d=()=>{l=null},f=e=>{e.pointerType!==`mouse`&&(l=null)};window.addEventListener(`pointermove`,u),window.addEventListener(`pointerdown`,u),window.addEventListener(`pointerup`,f),document.documentElement.addEventListener(`pointerleave`,d),window.addEventListener(`blur`,d);let p=Ge(),m=[],h=[],g=a?.live.turn,_=()=>{g!==a?.live.turn&&(g=a?.live.turn,m.length=0,h.length=0,ot(p))},v=e=>{_(),m.push(e)};a?.live.asked.add(v);let y={head:t.state.head,body:t.state.body},b=Dr(s,gn[y.head].feelings),x=zn(y),ee=x,te=x,S=1,C=new Uint8Array(6144),w=Wn(x,C);i.table(`uOutline`,0,w.width,w.height,w.bytes);let T=t.state.feeling??t.state.restingMood,E=Or(T,Te(V.calm),b),ne=Te(vi(E,a?.live.settleAt)),re={...wt[t.state.activity]},D=Te(E),O=Te(D),k=0,A=0,ce=[],le=[],de=Array(Zt*4).fill(0),fe={x:0,y:0,swirl:0},P=ut(),F={x:0,y:0,swirl:0},I=Qn(),Ce=Array(52).fill(0),we=Array(26).fill(0),L=zr(),R=Nt(),z=Hr(0,pi.blinkGap),B=0,Ee=0,H=0,U=n=>{let u=t.state,d=c.still??!1,f=c.target,g=c.framing===`face`,v={...ie,...c.params};_();let B=u.activity===`speaking`,V=u.form===`figure`&&R.amount<.02;if(d)st(p),h.length=0;else{if(!V)ot(p),h.length=0;else if(B||u.activity===`listening`){Qe(p,h,T,n);for(let e of m){let t=e.which===`any`?Ke(p):e.which;Ze(p,h,t,T,e.lead,e.options)}}nt(p,B&&V?a?a.live.voice:null:0,qe(T).size),lt(p,n)}m.length=0;let Te=ft(p),Ee=n*(1-Te);d||(H+=Ee);let U={width:e.clientWidth,height:e.clientHeight},De=Math.min(window.devicePixelRatio||1,2),W=Math.round(U.width*De),Oe=Math.round(U.height*De);(e.width!==W||e.height!==Oe)&&(e.width=W,e.height=Oe,r.viewport(0,0,W,Oe)),(u.head!==y.head||u.body!==y.body)&&(y={head:u.head,body:u.body},ee=x,te=zn(y),S=0,b=Dr(s,gn[y.head].feelings),Or(T,E,b)),S<1&&(S=d?1:Math.min(1,S+n/Se),x=S>=1?te:Bn(ee,te,hi(S)),w=Wn(x,C),i.table(`uOutline`,0,w.width,w.height,w.bytes));let ke=pi,Fe=f&&`current`in f,Ie=g?0:Cn,Le=Fe?_i(f.current,e,U,Ie):f;if(d||Le&&!Fe){if(L=zr(),Le&&Number.isFinite(Le.x)&&Number.isFinite(Le.y)){let e=Math.min(1,Math.max(-1,Le.x)),t=Math.min(1,Math.max(-1,Le.y));L.focus={x:e,y:t},L.head={x:e,y:t},L.body={x:e*ke.body.gain,y:t*ke.body.gain}}}else{tt(p)&&Ur(z,H,ke.blinkGap);let e=Wr(z,H,ke.blinkGap)?[0,0]:[1,1];Vr(L,o?Pr(l,U,Ie):null,ke,e,be,n,Le)}let Re=x.turn*Math.PI/180,ze=mt(p,L.head.x),Be=ze*Re,Ve=a?.live.over??G.over,K=u.feeling??u.restingMood;if(!mi(K,T)){let e=Math.hypot(K.pleasure-T.pleasure,K.arousal-T.arousal,K.dominance-T.dominance);T=K,Or(T,E,b),d||(A+=ve.kick*E.pop*Math.min(1,e/N)*Math.min(1,ye/Ve))}let q=wt[u.activity],J=vi(E,a?.live.settleAt);if(d)Me(ne,J),Ne(re,q),k=0,A=0;else{je(ne,J,n,Ve),Ae(re,q,n,G.over);let e=2*Math.PI*ve.hz,t=Math.max(1,Math.ceil(n*120));for(let r=0;r<t;r++)A+=(-e*e*k-2*ve.damping*e*A)*(n/t),k+=n/t*A}Tt(ne,re,D),d||Ht(fe,D,v.flow,p,Ee),_t(D,p,O),dt(p,P),Ut(fe,P,F);let He=D.bounce*Math.abs(Math.sin(H*5.2)),Y=D.tremble*Math.sin(H*41)*(.6+.4*Math.sin(H*7.3)),Ue=D.dart*Math.tanh(5*Math.sin(H*2.3))*(.75+.25*Math.sin(H*.9)),We=Math.exp(.16*k+.05*He);i.set(`uRes`,W,Oe),i.set(`uRange`,w.headRange,w.bodyRange),i.set(`uHead`,x.wide,x.half,x.pivot,x.depth),i.set(`uDrift`,x.drift*x.wide),i.set(`uBody`,x.top,x.base,x.neck,x.widest);let Ge=[Be,L.head.y*Re*.6-O.nod,L.tilt+O.roll];i.set(`uTurn`,...Ge),i.set(`uOpen`,L.openLeft,L.openRight);let Je=(L.gaze.x+O.gazeX+Ue)*pe.x*x.wide,Ye=(L.gaze.y+O.gazeY+.3*Ue)*pe.y*x.half;i.set(`uGaze`,Je,Ye),i.set(`uSway`,L.body.x*me+ht(p)),i.set(`uReach`,ze*ge.x+.0035*Y,L.head.y*ge.y+O.lift+.016*He+.02*k),i.set(`uZoom`,1+he*ke.leanIn*L.interest+O.lean);let X=x.eyes,Xe=O.eyeSize*O.eyeWide*(1+Math.max(O.uneven,0));i.set(`uEye`,X.x,X.y,X.halfWide,X.halfTall),i.set(`uPill`,X.pill),i.set(`uEyeSize`,O.eyeSize*Math.min(1,Un(x,Math.abs(Je))/Math.max(Xe,.001))),i.set(`uEyeForm`,O.eyeWide,O.eyeTall,(X.swing*O.eyeTilt-X.tilt)*Math.PI/180,O.uneven),i.set(`uLids`,O.lidTop,O.lidTopLean,O.lidBottom,O.lidBottomLean);let $e=gi(u.spikiness),et=Math.min(1,$e/se);i.set(`uFur`,xe*v.fur*D.fur*$e*P.fur),i.set(`uShow`,et,et),i.set(`uRag`,D.furRag);let rt=D.headWide/Math.sqrt(We),it=D.headTall*We;i.set(`uWide`,rt,D.shoulders),i.set(`uChin`,gi((v.chin+D.chin-ae)/(1-ae))),i.set(`uTall`,it),i.set(`uSag`,O.sag-.012*He),i.set(`uFlowed`,F.x,F.y,F.swirl);let at=Math.hypot(D.flowX,D.flowY)||1;i.set(`uFlow`,D.flowX/at,D.flowY/at,D.swirl),i.setList(`uRamp`,3,Pe(D.ramp,H,_e.swing,ce,D.hue)),i.setList(`uPatchColor`,3,Pe(D.body,H+40,_e.swing,le,D.hue));let ct=Math.sqrt(Math.min(1.2,x.widest/ue));for(let e=0;e<j.length;e++){let t=j[e];de[e*4]=t.x*x.widest+_e.wander*Math.sin(F.x*1.3+F.swirl*.8+e*2.1),de[e*4+1]=x.top-t.depth+_e.wander*Math.sin(F.y*1.3+F.swirl*.8+e*1.7+1.57),de[e*4+2]=t.radius*ct}i.setList(`uPatch`,4,de),i.set(`uSlide`,_e.slide),i.set(`uGlow`,v.glow*D.glow),i.set(`uSoft`,v.soft),i.set(`uBreath`,Math.sin(H*1.3));let ut=Math.hypot(L.headSpeed.x,L.headSpeed.y),pt=Kt(D,v.waveLength,v.spikeSize),gt=pt.length;Vt(R,u.form===`ball`,null,d,L.interest,ut,D.furPace*(1-Te),gt,D.furUp,D.furOften,n,v.spins>0?1/v.spins:0,pt.rag,pt.gap),d||qt(p,R,D,pt,n);let vt=M.radius*v.ballSize,[yt,bt]=R.waves;i.set(`uBall`,R.amount),fr(I,E,H,x,rt,it,Math.min(1,$e/oe),d,n);let xt=Math.min(1,Math.max(0,R.amount/.3)),St=pr(I,x,Ge,rt,it,1-xt*xt*(3-2*xt),Ce,we),Ct=g?Yt(U,x,{amount:R.amount,radius:vt,feel:D,spikiness:$e}):null;i.set(`uFace`,+!!g),i.set(`uUnit`,(Ct?.unit??Mr(U))*De),i.set(`uLift`,Ct?.lift??.15),i.setList(`uBlob`,4,Ce),i.setList(`uBlobFat`,2,we),i.set(`uBlobs`,St<0?0:1,.003+.02*Math.max(St,0)),i.set(`uSpin`,R.turned*v.spins*2*Math.PI),i.set(`uBallR`,vt);let Et=Math.min(1,M.eyeReach*vt/(X.x+X.halfWide),M.eyeReach*vt/(M.eyeRise*vt+X.halfTall)),Dt=Math.min(M.eyeRise*vt,Math.max(-M.eyeRise*vt,X.y*Et));i.set(`uBallEye`,Et,Dt/Et),i.set(`uWobble`,R.wobble),i.set(`uClock`,H),i.set(`uWaveA`,yt.x,yt.y,yt.z,Wt(yt,P)),i.set(`uWaveB`,bt.x,bt.y,bt.z,Wt(bt,P)),i.set(`uSpike`,M.spikeGap*v.spikeSize*D.furFine,vt*M.spikeHeight*$e*(.8+.2*L.interest)*(.6+.4*Math.min(D.fur,1.5)),gt),r.clear(r.COLOR_BUFFER_BIT),r.drawArrays(r.TRIANGLES,0,3)},De=e=>{let t=Math.min((e-(Ee||e))/1e3,.1);Ee=e,U(t),B=requestAnimationFrame(De)};return B=requestAnimationFrame(De),{update(e){c=e},destroy(){cancelAnimationFrame(B),a?.live.asked.delete(v),window.removeEventListener(`pointermove`,u),window.removeEventListener(`pointerdown`,u),window.removeEventListener(`pointerup`,f),document.documentElement.removeEventListener(`pointerleave`,d),window.removeEventListener(`blur`,d)}}}var bi=`(prefers-reduced-motion: reduce)`;function xi(e){let t=window.matchMedia(bi);return t.addEventListener(`change`,e),()=>t.removeEventListener(`change`,e)}function Si({visi:e,target:t,framing:n,still:r,className:i,style:a,label:o=`A figure with two glowing eyes`}){let s=(0,b.useRef)(null),c=(0,b.useRef)(null),l=(0,b.useSyncExternalStore)(xi,()=>window.matchMedia(bi).matches,()=>!1),u={target:t,framing:n,still:r||l},d=(0,b.useRef)(u);return(0,b.useEffect)(()=>{let t=s.current;if(t){try{c.current=yi(t,e,d.current)}catch(e){console.error(e);return}return()=>{c.current?.destroy(),c.current=null}}},[e]),(0,b.useEffect)(()=>{d.current=u,c.current?.update(u)}),(0,x.jsx)(`canvas`,{ref:s,role:`img`,"aria-label":o,className:i,style:{display:`block`,width:`100%`,height:`100%`,touchAction:`none`,...a}})}var Ci={tom:{figure:`sprout`,spikiness:.15,stops:[`#ff9a6b`,`#ff7a4d`,`#f2603a`,`#ffd2b8`,`#c4462a`]},billing:{figure:`flame`,spikiness:.55,stops:[`#ffd84d`,`#ffc21f`,`#f2a900`,`#fff0b3`,`#c98a00`]},dispatch:{figure:`sentinel`,spikiness:.05,stops:[`#4fd6e0`,`#1fb8c9`,`#0f97b0`,`#b8f0f2`,`#0b6e86`]},parts:{figure:`warden`,spikiness:.3,stops:[`#8ee07a`,`#5cc94a`,`#3fae3a`,`#d4f5c6`,`#2a7f2e`]},collections:{figure:`keeper`,spikiness:.2,stops:[`#c3a6ff`,`#a07cf5`,`#7f56e0`,`#e6dbff`,`#5a37b0`]},renewals:{figure:`lantern`,spikiness:.1,stops:[`#8fb8ff`,`#5f95f5`,`#3a73e0`,`#d6e4ff`,`#2550a8`]}},wi={idle:`neutral`,happy:`delighted`,working:`curious`,waiting:`calm`,talking:`warm`,listening:`calm`},Ti={neutral:0,delighted:0,curious:40,calm:-40,warm:20},Ei=[`unsure`,`startled`,`angry`,`deflated`,`docile`,`disdainful`];function Di(e,t,n){let r=Number.parseInt(e.slice(1),16),i=(r>>16&255)/255,a=(r>>8&255)/255,o=(r&255)/255,s=.299*i+.587*a+.114*o,c=(.596*i-.274*a-.322*o)*(1-n),l=(.211*i-.523*a+.312*o)*(1-n),u=t*Math.PI/180,d=Math.cos(u)*c-Math.sin(u)*l,f=Math.sin(u)*c+Math.cos(u)*l,p=e=>Math.round(Math.min(1,Math.max(0,e))*255).toString(16).padStart(2,`0`);return`#${p(s+.956*d+.621*f)}${p(s-.272*d-.647*f)}${p(s-1.106*d+1.703*f)}`}var Oi=.1;function ki(e){let{figure:t,spikiness:n,stops:r}=Ci[e],i={};for(let[e,t]of Object.entries(Ti))i[e]=r.map(e=>Di(e,t,Oi));for(let e of Ei)i[e]=r.map(e=>Di(e,0,Oi));return fi({figure:t,restingMood:`neutral`,spikiness:n,ballWhileWorking:!1,colours:{feelings:i}})}var Ai=10,ji=0,Mi;function Ni(){if(Mi===void 0)try{let e=document.createElement(`canvas`).getContext(`webgl`);Mi=!!e,e?.getExtension(`WEBGL_lose_context`)?.loseContext()}catch{Mi=!1}return Mi}function Pi(e,t){let n=wi[t];t===`talking`?e.speak():t===`working`?e.think():t===`waiting`||t===`listening`?e.listen():e.idle(),t===`idle`?e.feel(null):t===`happy`?e.feel(n,{hold:2.5}):e.feel(n,{settleMotion:!0})}var Fi=class extends b.Component{state={failed:!1};static getDerivedStateFromError(){return{failed:!0}}componentDidCatch(){}render(){return this.state.failed?this.props.fallback:this.props.children}},Ii={tom:{name:`wrench`,icon:(0,x.jsx)(`path`,{d:`M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z`})},billing:{name:`coin`,icon:(0,x.jsxs)(x.Fragment,{children:[(0,x.jsx)(`circle`,{cx:`12`,cy:`12`,r:`9`}),(0,x.jsx)(`path`,{d:`M15 8.6a4 4 0 1 0 0 6.8M7.5 10.6h5M7.5 13.4h5`})]})},dispatch:{name:`calendar`,icon:(0,x.jsx)(`path`,{d:`M4 6h16v14H4zM4 10.5h16M8.5 3.5v5M15.5 3.5v5`})},parts:{name:`gear`,icon:(0,x.jsxs)(x.Fragment,{children:[(0,x.jsx)(`circle`,{cx:`12`,cy:`12`,r:`3`}),(0,x.jsx)(`circle`,{cx:`12`,cy:`12`,r:`6.5`}),(0,x.jsx)(`path`,{d:`M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1`})]})},collections:{name:`receipt`,icon:(0,x.jsx)(`path`,{d:`M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3`})},renewals:{name:`renew`,icon:(0,x.jsx)(`path`,{d:`M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4`})}};function Li({face:e,size:t,working:n}){let r=Math.max(14,Math.round(t*.34)),i=Ii[e];return(0,x.jsx)(`span`,{className:`agent-badge`,"data-role":i.name,"data-working":n?``:void 0,"aria-hidden":`true`,style:{width:r,height:r,background:Ci[e].stops[2]},children:(0,x.jsx)(`svg`,{viewBox:`0 0 24 24`,width:Math.round(r*.62),height:Math.round(r*.62),fill:`none`,stroke:`#fff`,strokeWidth:2.4,strokeLinecap:`round`,strokeLinejoin:`round`,children:i.icon})})}function Ri({face:e,size:t,label:n}){let[r]=(0,b.useState)(()=>ki(e)),i=m(e);return(0,b.useEffect)(()=>Pi(r,i),[r,i]),(0,x.jsxs)(`span`,{className:`agent-face`,style:{display:`block`,position:`relative`,width:t,height:t,flex:`none`},children:[(0,x.jsx)(Si,{visi:r,framing:`face`,label:n}),(0,x.jsx)(Li,{face:e,size:t,working:i===`working`})]})}function zi({face:e,size:t,fallback:n,label:r=`AI employee`}){let[i,a]=(0,b.useState)(!1);return(0,b.useEffect)(()=>{if(!(!Ni()||ji>=Ai))return ji+=1,a(!0),()=>{--ji}},[]),i?(0,x.jsx)(Fi,{fallback:n,children:(0,x.jsx)(Ri,{face:e,size:t,label:r})}):(0,x.jsx)(x.Fragment,{children:n})}var Bi={sun:{colour:`rgb(247 194 29)`,glyph:`sun`},search:{colour:`rgb(34 197 94)`,glyph:`search`},checklist:{colour:`rgb(249 115 22)`,glyph:`checklist`},inbox:{colour:`rgb(59 130 246)`,glyph:`inbox`}};function Vi(e){let t=e.map(e=>e.kind);return t.some(e=>e===`schedule`)?`sun`:t.some(e=>e.startsWith(`calendar-`))?`search`:t.some(e=>e.startsWith(`email-`))?`inbox`:`checklist`}var Hi=5,Ui=e=>e.trim().toLowerCase();function Wi(e,t,n,r,i=[],a=[]){let o=Ui(e),s=new Set(t.map(e=>Ui(e.name))),c=e=>o===``||Ui(e).includes(o);return[{title:`People in this conversation`,items:t.filter(e=>c(e.name)).map(e=>({kind:`person`,key:`person:${e.name}`,name:e.name}))},{title:`People you know`,items:i.filter(e=>!(e.name!==null&&s.has(Ui(e.name)))).map(e=>({kind:`known`,key:`known:${e.email.toLowerCase()}`,name:e.name??e.email,email:e.email,relationship:e.relationship}))},{title:`Routines`,items:n.filter(e=>c(e.name)).map(e=>({kind:`routine`,key:`routine:${e.id}`,name:e.name,icon:e.icon}))},{title:`Threads`,items:a.filter(e=>e.title.trim()!==``&&c(e.title)).slice(0,Hi).map((e,t,n)=>{let r=n.filter(t=>t.title===e.title),i=r.length>1?`${e.title} (${r.indexOf(e)+1})`:e.title;return{kind:`thread`,key:`thread:${e.id}`,name:i,threadId:e.id}})},{title:`AI employees`,items:r&&c(r.name)?[{kind:`agent`,key:`agent:${r.name}`,name:r.name,owner:r.owner,slug:r.slug}]:[]}].filter(e=>e.items.length>0)}function Gi(e){return`@${e.name}`}function Ki(e,t){let n=e.slice(0,t),r=n.lastIndexOf(`@`);if(r<0||r>0&&!/\s/.test(n.charAt(r-1)))return null;let i=n.slice(r+1);return/[\n\r]/.test(i)?null:{start:r,query:i}}function qi(e,t,n){let r=Ki(e,t);if(!r)return{text:e,caret:t};let i=`${Gi(n)} `;return{text:e.slice(0,r.start)+i+e.slice(t),caret:r.start+i.length}}function Ji(e){return e.flatMap(e=>e.items)}function Yi(e,t){let n=[];for(let[r,i]of t)Xi(e,`@${r}`)&&!n.some(e=>e.threadId===i)&&n.push({kind:`thread`,threadId:i});return n.slice(0,5)}function Xi(e,t){let n=0;for(;;){let r=e.indexOf(t,n);if(r<0)return!1;let i=r===0||/\s/.test(e.charAt(r-1)),a=e.charAt(r+t.length);if(i&&(a===``||!/[\p{L}\p{N}]/u.test(a)))return!0;n=r+1}}var Zi=9e4;function Qi(){if(typeof window>`u`||typeof MediaRecorder>`u`)return null;for(let e of[`audio/webm;codecs=opus`,`audio/webm`,`audio/mp4`,`audio/ogg;codecs=opus`])if(MediaRecorder.isTypeSupported(e))return e;return``}async function $i(e){let t=new Uint8Array(await e.arrayBuffer()),n=``;for(let e=0;e<t.length;e+=32768)n+=String.fromCharCode(...t.subarray(e,e+32768));return btoa(n)}function ea(e,t){let n=t.trim();if(!n)return e;let r=e.replace(/\s+$/,``),i=!r||/[.!?]$/.test(r)?n.charAt(0).toUpperCase()+n.slice(1):n;return r?`${r} ${i}`:i}var ta=(0,x.jsxs)(`svg`,{width:`18`,height:`18`,viewBox:`0 0 24 24`,"aria-hidden":`true`,fill:`none`,stroke:`currentColor`,strokeWidth:`2`,strokeLinecap:`round`,strokeLinejoin:`round`,children:[(0,x.jsx)(`rect`,{x:`9`,y:`3`,width:`6`,height:`11`,rx:`3`}),(0,x.jsx)(`path`,{d:`M5 11a7 7 0 0 0 14 0M12 18v3`})]});function na(e){let t=Qi();return t===null?null:(0,x.jsx)(ra,{...e,type:t})}function ra(e){return f(a.dictation.available)===!0?(0,x.jsx)(ia,{...e}):null}function ia(e){let[t,n]=(0,b.useState)(`idle`),r=(0,b.useRef)(null),i=(0,b.useRef)(void 0),o=d(a.dictation.transcribeClip),s=e.type,c=(0,b.useRef)(e.text);c.current=e.text;let l=(0,b.useRef)(!1);(0,b.useEffect)(()=>(l.current=!1,()=>{if(l.current=!0,window.clearTimeout(i.current),r.current?.state===`recording`){r.current.onstop=null,r.current.stop();for(let e of r.current.stream.getTracks())e.stop()}}),[]);async function u(t,r){n(`working`);try{let{text:n,off:i,limited:a}=await o({audio:await $i(new Blob(t,{type:r})),mime:r,language:navigator.language?.slice(0,2).toLowerCase()});if(l.current)return;n?e.onText(ea(c.current,n)):a?e.onProblem(`That's a lot of dictation for now. Try again in a minute.`):i?e.onProblem(`Dictation isn't switched on for you yet.`):e.onProblem(`Nothing was heard. Try again.`)}catch{l.current||e.onProblem(`Dictation stopped. Try again.`)}l.current||n(`idle`)}async function f(){if(t===`working`)return;if(t===`recording`){window.clearTimeout(i.current),r.current?.stop();return}let a;try{a=await navigator.mediaDevices.getUserMedia({audio:!0})}catch{e.onProblem(`Allow the microphone for this site to dictate.`);return}if(l.current){for(let e of a.getTracks())e.stop();return}let o=new MediaRecorder(a,s?{mimeType:s}:void 0),c=[];o.ondataavailable=e=>{e.data.size>0&&c.push(e.data)},o.onstop=()=>{for(let e of a.getTracks())e.stop();r.current=null,u(c,o.mimeType||s||`audio/webm`)},r.current=o,o.start(),n(`recording`),i.current=window.setTimeout(()=>o.state===`recording`&&o.stop(),Zi)}return(0,x.jsx)(`button`,{type:`button`,className:`attach dictate${t===`recording`?` on`:``}`,"aria-label":t===`recording`?`Stop dictating`:`Dictate`,"aria-pressed":t===`recording`,"aria-busy":t===`working`,title:t===`recording`?`Stop dictating`:t===`working`?`Writing it out`:`Dictate`,onClick:()=>void f(),children:ta})}var aa=e=>(window.addEventListener(`online`,e),window.addEventListener(`offline`,e),()=>{window.removeEventListener(`online`,e),window.removeEventListener(`offline`,e)});function oa(){return(0,b.useSyncExternalStore)(aa,()=>navigator.onLine,()=>!0)}function sa(i){let[a,o]=(0,b.useState)(!1),s=(0,b.useRef)(null),c=i.align??`end`,l=t(`${i.up?`bottom`:`top`} ${c===`end`?`right`:`left`}`);(0,b.useEffect)(()=>{if(!a)return;let e=e=>{s.current&&!s.current.contains(e.target)&&o(!1)},t=e=>{e.key===`Escape`&&o(!1)};return document.addEventListener(`pointerdown`,e),document.addEventListener(`keydown`,t),()=>{document.removeEventListener(`pointerdown`,e),document.removeEventListener(`keydown`,t)}},[a]);let u=e=>{if(!a||![`ArrowDown`,`ArrowUp`,`Home`,`End`].includes(e.key))return;let t=[...s.current?.querySelectorAll(`[role^="menuitem"]:not(:disabled)`)??[]];if(!t.length)return;e.preventDefault();let n=t.indexOf(document.activeElement);t[e.key===`Home`?0:e.key===`End`?t.length-1:e.key===`ArrowDown`?(n+1)%t.length:(n-1+t.length)%t.length]?.focus()},d=i.groups.some(e=>e.rows.some(e=>e.checked!==void 0));return(0,x.jsxs)(`div`,{className:`tm-wrap${i.className?` ${i.className}`:``}`,ref:s,onKeyDown:u,children:[(0,x.jsx)(`button`,{type:`button`,className:i.triggerClass??`tm-trigger`,"aria-haspopup":`menu`,"aria-expanded":a,"aria-label":i.label,onClick:()=>o(e=>!e),children:i.trigger}),(0,x.jsx)(n,{children:a&&(0,x.jsx)(r.div,{role:`menu`,"aria-label":i.label,className:`tm-menu tm-${c}${i.tick===`left`?` tm-tick-left`:``}${i.up?` tm-up`:``}`,...l,style:{...l.style,...i.width?{minWidth:i.width}:{}},children:i.groups.map((t,n)=>(0,x.jsxs)(`div`,{role:`group`,"aria-label":t.label,children:[n>0&&(0,x.jsx)(`div`,{role:`separator`,className:`tm-rule`}),t.label&&(0,x.jsx)(`div`,{className:`tm-label`,children:t.label}),t.rows.map(t=>(0,x.jsxs)(`button`,{type:`button`,role:t.checked===void 0?`menuitem`:`menuitemradio`,"aria-checked":t.checked===void 0?void 0:t.checked,disabled:t.disabled,className:`tm-row${t.danger?` danger`:``}${d?` radio`:``}`,onClick:()=>{o(!1),t.onSelect()},children:[t.icon&&(0,x.jsx)(e,{name:t.icon,size:16}),(0,x.jsxs)(`span`,{className:`tm-text`,children:[t.label,t.note&&(0,x.jsx)(`span`,{className:`tm-note`,children:t.note})]}),t.checked&&(0,x.jsx)(`span`,{className:`tm-tick`,"aria-hidden":`true`,children:i.tick===`left`?(0,x.jsx)(`span`,{className:`tm-dot`}):(0,x.jsx)(e,{name:`tick`,size:16})})]},t.label))]},t.label??n))},`menu`)})]})}var ca=()=>[];function la(){return(0,x.jsxs)(`svg`,{width:`16`,height:`16`,viewBox:`0 0 24 24`,"aria-hidden":`true`,fill:`none`,stroke:`currentColor`,strokeWidth:`2`,strokeLinecap:`round`,strokeLinejoin:`round`,children:[(0,x.jsx)(`path`,{d:`M12 3l6.4 2.6L21 12l-2.6 6.4L12 21l-6.4-2.6L3 12l2.6-6.4Z`}),(0,x.jsx)(`path`,{d:`m9 12 2 2 4-4`})]})}var ua=/^yes,? send it anyway[.!]?$/i,da={type:`spring`,duration:.3,bounce:0},fa={newJob:`plus`,search:`search`,needsYou:`alert`,activity:`activity`,settings:`settings`,attach:`attach`,send:`send`,panel:`sidebar`,close:`close`,done:`check`,mac:`monitor`,chevron:`chevronDown`,running:`running`,allJobs:`books`,pin:`pin`};function pa({name:t,size:n=20,className:r}){return(0,x.jsx)(e,{name:fa[t],size:n,className:r})}function ma(){return S.slug}function ha({size:e=44,slug:t,face:n,faceSize:r}){let i=(0,x.jsx)(`img`,{className:`agent-logo`,src:E(t??S.slug),width:e,height:e,alt:``});return n?(0,x.jsx)(zi,{face:n,size:r??e,fallback:i}):i}function ga(e){return(0,x.jsx)(`button`,{type:e.type??`button`,className:`button button-${e.kind??`secondary`}${e.className?` ${e.className}`:``}`,onClick:e.onClick,disabled:e.disabled,"aria-label":e.label,children:e.children})}var _a=`image/png,image/jpeg,image/gif,image/webp,application/pdf`,va=5,ya=2e4,ba=`Wait for the reply to finish`,xa=`Still answering. Your message stays here: press send when it's done.`,Sa=320;function Ca(e){return e<1024?`${e} B`:e<1048576?`${Math.round(e/1024)} KB`:`${(e/1048576).toFixed(1)} MB`}function wa(t){let n=oa(),r=!!t.needsConnection&&!n,[a,d]=(0,b.useState)(()=>t.initial??(t.draftKey?i(t.draftKey):``)),f=t.draftKey;(0,b.useEffect)(()=>{f&&a!==t.initial&&u(f,a)},[f,a,t.initial]);let m=t.serverDraft,h=m?.value,_=(0,b.useRef)(null),y=(0,b.useRef)(a);y.current=a;let ee=(0,b.useRef)(!1),te=(0,b.useRef)(a),S=m?.save;(0,b.useEffect)(()=>{m&&h!==void 0&&_.current===null&&(t.initial===void 0?(_.current=h??``,a===te.current&&h!==null&&h!==a&&d(h)):_.current=a)},[h]),(0,b.useEffect)(()=>{if(!S||_.current===null||a===_.current)return;ee.current=!0;let e=setTimeout(()=>{ee.current=!1,_.current=a,S(a)},800);return()=>clearTimeout(e)},[a,S]),(0,b.useEffect)(()=>()=>{ee.current&&S&&S(y.current)},[S]);let[C,w]=(0,b.useState)(null),[T,ne]=(0,b.useState)(0),[re,D]=(0,b.useState)(null),[ie,ae]=(0,b.useState)(0),oe=(0,b.useRef)(null),se=(0,b.useRef)(new Map),k=t.modes&&t.mentions?Ki(a,T):null,A=(t.mentions?.useKnown??ca)(k?k.query:null),ce=k&&t.mentions&&re!==k.start?Wi(k.query,t.mentions.people,t.mentions.routines,t.mentions.agent,A,t.mentions.threads??[]):[],le=Ji(ce),j=le.length>0,ue=Math.min(ie,Math.max(0,le.length-1));(0,b.useLayoutEffect)(()=>{oe.current!==null&&F.current&&(F.current.setSelectionRange(oe.current,oe.current),ne(oe.current),oe.current=null)},[a]);let M=(0,b.useRef)(null),de=(0,b.useRef)(null),fe=(0,b.useRef)(null),pe=(0,b.useRef)(null),me=k?.start??null;(0,b.useEffect)(()=>{if(C===null&&!j)return;let e=()=>{me!==null&&D(me)},t=t=>{let n=t.target;C===`plus`&&!fe.current?.contains(n)&&w(null),j&&!M.current?.contains(n)&&!F.current?.contains(n)&&e()},n=t=>{if(t.key===`Escape`){if(C){let e=pe.current;w(null),e?.focus()}else j&&(e(),F.current?.focus())}},r=()=>{w(null),e()},i=e=>{let t=e.target;t instanceof Element&&t.closest(`.composer-pop`)||r()};return document.addEventListener(`pointerdown`,t,!0),document.addEventListener(`keydown`,n,!0),window.addEventListener(`blur`,r),window.addEventListener(`scroll`,i,!0),()=>{document.removeEventListener(`pointerdown`,t,!0),document.removeEventListener(`keydown`,n,!0),window.removeEventListener(`blur`,r),window.removeEventListener(`scroll`,i,!0)}},[C,j,me]);async function he(e){w(null);try{if(e===`docs`){let e=await l.createDoc(`Untitled document`);v({name:`content`,section:`docs`,id:e.id})}else if(e===`decks`){let e=await l.createDeck(`Untitled deck`);v({name:`content`,section:`decks`,id:e.id})}else{let e=await l.startRecording(`Recording`);v({name:`content`,section:`recordings`,id:e.id})}}catch{P(`That didn't work. Try again.`)}}let[ge,_e]=(0,b.useState)(!1),ve=(0,b.useRef)(!1),[N,ye]=(0,b.useState)([]),[be,xe]=(0,b.useState)(!1),[Se,P]=(0,b.useState)(null),F=(0,b.useRef)(null),I=(0,b.useRef)(null),Ce=(0,b.useRef)(0),we=(0,b.useRef)(0),L=(0,b.useRef)(N);L.current=N;let R=g(`attachments`);(0,b.useLayoutEffect)(()=>{let e=F.current;e&&(e.style.height=`auto`,e.style.height=`${Math.min(e.scrollHeight,Sa)}px`,e.style.overflowY=e.scrollHeight>Sa?`auto`:`hidden`)},[a]),(0,b.useEffect)(()=>{t.autoFocus&&F.current?.focus()},[t.autoFocus]),(0,b.useEffect)(()=>()=>L.current.forEach(e=>{e.preview&&URL.revokeObjectURL(e.preview)}),[]);let z=(0,b.useRef)(Promise.resolve());function B(e){let t=z.current.then(()=>p.upload(e.file));z.current=t.catch(()=>void 0),t.then(t=>ye(n=>n.map(n=>n.key===e.key?{...n,status:`ready`,attachment:t}:n))).catch(t=>ye(n=>n.map(n=>n.key===e.key?{...n,status:`failed`,error:c(t,`That file can't be attached.`)}:n)))}function V(e){let t=Array.from(e),n=Math.max(0,va-N.length);P(t.length>n?`Only ${va} files go with a message. ${t.length-n} not added.`:null);let r=t.slice(0,n).map(e=>{Ce.current+=1;let t=o(e);return{key:`file-${Ce.current}`,file:e,preview:!t&&e.type.startsWith(`image/`)?URL.createObjectURL(e):void 0,status:t?`failed`:`uploading`,...t?{error:t}:{}}});r.length&&(ye(e=>[...e,...r]),r.filter(e=>e.status===`uploading`).forEach(B))}function Te(e){let t=N.find(t=>t.key===e);t?.preview&&URL.revokeObjectURL(t.preview),t?.attachment&&p.discard(t.attachment.id).catch(()=>void 0),ye(t=>t.filter(t=>t.key!==e)),P(null)}(0,b.useEffect)(()=>{t.locked||P(e=>e===xa||e?.startsWith(ba)?null:e)},[t.locked]);let Ee=N.some(e=>e.status===`uploading`),H=N.flatMap(e=>e.status===`ready`&&e.attachment?[e.attachment]:[]),U=!!t.approvalWaiting&&H.length===0&&([`approve`,`decline`].includes(O(a))||ua.test(a.trim())),De=Yi(a.trim(),se.current).length>0,W=!!t.queueing&&!!t.onQueue&&!U&&!De,Oe=!!t.queueing&&!U&&De,G=N.some(e=>e.status===`failed`),ke=(a.trim().length>0||H.length>0)&&!ge&&!Ee&&(!t.locked||U||W||Oe)&&!(W&&H.length>0)&&!r;async function Ae(e=!1){if(t.locked&&!U&&!W&&!Oe&&a.trim()&&!ve.current){P(xa);return}if(!ke||ve.current)return;if(L.current.some(e=>e.status===`failed`)){P(`One file can't be sent. Take it off, then send.`);return}ve.current=!0;let n=a.trim(),r=L.current;d(``),ye([]),P(null),_e(!0);let o=!0;try{o=W&&e&&t.onInterrupt?await t.onInterrupt(n,Yi(n,se.current))!==!1:W&&t.onQueue?await t.onQueue(n,Yi(n,se.current))!==!1:await t.onSend(n,`everyone`,H,Yi(n,se.current))!==!1}catch{o=!1}finally{ve.current=!1,_e(!1),F.current?.focus()}if(o){for(let e of r)e.preview&&URL.revokeObjectURL(e.preview);se.current.clear(),_.current=``,t.serverDraft?.clear()}else{d(e=>e||n),ye(e=>e.length?e:r);let e=t.failureReason?.();P(e?`${e} Your message is back in the box.`:`That didn't send. Your message is back in the box: press send to try again.`),f&&i(f)===``&&u(f,n)}}function je(){let e=F.current,t=e?e.selectionStart:a.length,n=a.slice(0,t),r=n&&!/\s$/.test(n)?` `:``,i=`${n}${r}@${a.slice(t)}`;oe.current=n.length+r.length+1,D(null),w(null),ae(0),d(i),e?.focus()}function Me(e){e.kind===`thread`&&se.current.set(e.name,e.threadId);let t=qi(a,T,e);oe.current=t.caret,D(k?.start??null),ae(0),d(t.text),F.current?.focus()}return(0,x.jsxs)(`form`,{className:`composer${t.large?` composer-large`:``}${be?` composer-dragging`:``}`,onSubmit:e=>{e.preventDefault(),Ae()},onDragEnter:e=>{R&&e.dataTransfer.types.includes(`Files`)&&(we.current+=1,xe(!0))},onDragLeave:()=>{--we.current,we.current<=0&&(we.current=0,xe(!1))},onDragOver:e=>{R&&e.dataTransfer.types.includes(`Files`)&&e.preventDefault()},onDrop:e=>{we.current=0,xe(!1),R&&e.dataTransfer.files.length&&(e.preventDefault(),V(e.dataTransfer.files))},children:[(r||Se)&&(0,x.jsx)(`p`,{className:`composer-note`,role:`status`,children:r?`You're offline. Your message is kept here: send it when you're back online.`:Se}),t.suggestions&&t.suggestions.length>0&&!a&&(0,x.jsx)(`div`,{className:`composer-chips`,role:`group`,"aria-label":`Suggested replies`,children:t.suggestions.map(e=>(0,x.jsx)(`button`,{type:`button`,className:`composer-chip`,onClick:()=>t.onSuggest?.(e),children:e},e))}),(0,x.jsx)(`textarea`,{ref:F,rows:1,value:a,maxLength:ya,placeholder:t.placeholder,onChange:e=>{let t=e.target.value.slice(0,ya);d(t),ne(Math.min(e.target.selectionStart,t.length)),ae(0),P(e.target.value.length>ya?`A message holds up to ${ya.toLocaleString()} characters. The rest was cut off.`:null)},onSelect:e=>ne(e.currentTarget.selectionStart),onKeyDown:e=>{if(j&&!e.nativeEvent.isComposing){if(e.key===`ArrowDown`||e.key===`ArrowUp`){e.preventDefault();let t=e.key===`ArrowDown`?1:-1;ae((ue+t+le.length)%le.length);return}if(e.key===`Enter`||e.key===`Tab`){let t=le[ue];if(t){e.preventDefault(),Me(t);return}}if(e.key===`Escape`&&k){e.preventDefault(),D(k.start);return}}e.key===`Escape`&&t.onEscapeStop&&C===null&&!j&&!e.nativeEvent.isComposing?(e.preventDefault(),t.onEscapeStop()):e.key===`Enter`&&(e.metaKey||e.ctrlKey)&&!e.nativeEvent.isComposing&&t.queueing&&!U?(e.preventDefault(),a.trim()?Ae(!0):t.onSendFirstQueuedNow?.()):e.key===`Enter`&&!e.shiftKey&&!e.nativeEvent.isComposing&&(e.preventDefault(),Ae())},onPaste:e=>{let t=e.clipboardData.getData(`text/plain`);if(t.length>ya&&R){e.preventDefault(),V([s(t)]);return}let n=Array.from(e.clipboardData.files).filter(e=>e.type.startsWith(`image/`));n.length&&R&&(e.preventDefault(),V(n))},"aria-label":t.placeholder}),N.length>0&&(0,x.jsx)(`div`,{className:`attach-list`,children:N.map(e=>(0,x.jsx)(Ta,{name:e.file.name,size:e.file.size,type:e.file.type,preview:e.preview,uploading:e.status===`uploading`,error:e.error,onRemove:()=>Te(e.key)},e.key))}),(0,x.jsxs)(`div`,{className:`composer-bar`,children:[(0,x.jsxs)(`div`,{className:`composer-tools`,children:[!t.modes&&g(`attachments`)&&(0,x.jsx)(`button`,{type:`button`,className:`attach`,"aria-label":`Add files`,title:R?`Add files`:`Files go to everyone in the job`,disabled:!R||N.length>=va,onClick:()=>I.current?.click(),children:(0,x.jsx)(`svg`,{width:`18`,height:`18`,viewBox:`0 0 24 24`,"aria-hidden":`true`,fill:`none`,stroke:`currentColor`,strokeWidth:`2`,strokeLinecap:`round`,strokeLinejoin:`round`,children:(0,x.jsx)(`path`,{d:`M21 11.5 12.6 19.9a5.5 5.5 0 0 1-7.8-7.8l8.5-8.5a3.7 3.7 0 0 1 5.2 5.2l-8.5 8.5a1.8 1.8 0 0 1-2.6-2.6l7.8-7.8`})})}),(0,x.jsx)(`input`,{ref:I,type:`file`,multiple:!0,accept:_a,hidden:!0,onChange:e=>{V(e.target.files??[]),e.target.value=``}}),t.modes&&(0,x.jsxs)(x.Fragment,{children:[g(`mentions`)&&(0,x.jsxs)(`div`,{className:`composer-menu-wrap`,ref:M,children:[(0,x.jsx)(`button`,{ref:de,type:`button`,className:`composer-tool`,"aria-label":`Mention someone`,"data-tip":`Mention`,"aria-expanded":j,"aria-haspopup":`listbox`,onClick:je,children:(0,x.jsx)(e,{name:`atSign`,size:14,stroke:2})}),j&&(0,x.jsx)(`div`,{className:`composer-pop composer-at`,role:`listbox`,"aria-label":`Mention`,"aria-activedescendant":le[ue]?`mention-${ue}`:void 0,children:(()=>{let t=-1;return ce.map(n=>(0,x.jsxs)(`div`,{role:`group`,"aria-label":n.title,className:`composer-at-group`,children:[(0,x.jsx)(`p`,{className:`composer-at-title`,children:n.title}),n.items.map(n=>{t+=1;let r=t;return(0,x.jsxs)(`button`,{id:`mention-${r}`,type:`button`,role:`option`,"aria-selected":r===ue,className:r===ue?`on`:void 0,onMouseEnter:()=>ae(r),onMouseDown:e=>e.preventDefault(),onClick:()=>Me(n),children:[(n.kind===`person`||n.kind===`known`)&&(0,x.jsx)(Oa,{name:n.name,size:20}),n.kind===`thread`&&(0,x.jsx)(`span`,{className:`composer-at-tile composer-at-thread`,children:(0,x.jsx)(e,{name:`chat`,size:14,stroke:1.5})}),n.kind===`routine`&&(0,x.jsx)(`span`,{className:`composer-at-tile`,style:{background:Bi[n.icon].colour},children:(0,x.jsx)(e,{name:Bi[n.icon].glyph,size:14,stroke:1.5})}),n.kind===`agent`&&(0,x.jsx)(`img`,{className:`composer-at-mascot`,src:E(n.slug),width:20,height:20,alt:``}),n.kind===`agent`?(0,x.jsxs)(`span`,{className:`composer-at-agent`,children:[(0,x.jsx)(`span`,{className:`composer-at-name`,children:n.name}),(0,x.jsxs)(`span`,{className:`composer-at-sub`,children:[n.owner,`'s agent`]})]}):n.kind===`known`?(0,x.jsxs)(`span`,{className:`composer-at-agent`,children:[(0,x.jsx)(`span`,{className:`composer-at-label`,children:n.name}),(0,x.jsx)(`span`,{className:`composer-at-sub`,children:n.relationship??(n.name===n.email?``:n.email)})]}):(0,x.jsx)(`span`,{className:`composer-at-label`,children:n.name})]},n.key)})]},n.title))})()})]}),(g(`attachments`)||g(`content-items`))&&(0,x.jsxs)(`div`,{className:`composer-menu-wrap`,ref:fe,children:[(0,x.jsx)(`button`,{ref:pe,type:`button`,className:`composer-tool`,"aria-label":`Create new`,"data-tip":`Create new`,"aria-expanded":C===`plus`,onClick:()=>w(C===`plus`?null:`plus`),children:(0,x.jsx)(e,{name:`plus`,size:14,stroke:2})}),C===`plus`&&(0,x.jsxs)(`div`,{className:`composer-pop`,role:`menu`,"aria-label":`Create new`,children:[g(`attachments`)&&(0,x.jsxs)(`button`,{type:`button`,role:`menuitem`,disabled:!R,onClick:()=>{w(null),I.current?.click()},children:[(0,x.jsx)(e,{name:`attach`,size:16}),`Add files`]}),g(`attachments`)&&g(`content-items`)&&(0,x.jsx)(`div`,{className:`composer-pop-sep`,role:`separator`}),g(`content-items`)&&(0,x.jsxs)(x.Fragment,{children:[(0,x.jsxs)(`button`,{type:`button`,role:`menuitem`,onClick:()=>void he(`docs`),children:[(0,x.jsx)(e,{name:`doc`,size:16}),`New doc`]}),(0,x.jsxs)(`button`,{type:`button`,role:`menuitem`,onClick:()=>void he(`decks`),children:[(0,x.jsx)(e,{name:`monitor`,size:16}),`New deck`]}),(0,x.jsxs)(`button`,{type:`button`,role:`menuitem`,onClick:()=>void he(`recordings`),children:[(0,x.jsx)(e,{name:`mic`,size:16}),`New recording`]})]})]})]}),t.privacy?.menu&&(0,x.jsx)(sa,{up:!0,align:`start`,tick:`right`,label:`Who can ask: ${t.privacy.label}`,triggerClass:`composer-tool`,groups:t.privacy.menu,trigger:(0,x.jsxs)(x.Fragment,{children:[(0,x.jsx)(la,{}),(0,x.jsx)(`span`,{className:`composer-tool-label`,children:t.privacy.label})]})}),t.privacy&&!t.privacy.menu&&(0,x.jsxs)(`button`,{type:`button`,className:`composer-tool`,"aria-label":`Who can ask: ${t.privacy.label}`,"data-tip":`Who can ask: ${t.privacy.label}`,onClick:t.privacy.onOpen,children:[(0,x.jsxs)(`svg`,{width:`16`,height:`16`,viewBox:`0 0 24 24`,"aria-hidden":`true`,fill:`none`,stroke:`currentColor`,strokeWidth:`2`,strokeLinecap:`round`,strokeLinejoin:`round`,children:[(0,x.jsx)(`path`,{d:`M12 3l6.4 2.6L21 12l-2.6 6.4L12 21l-6.4-2.6L3 12l2.6-6.4Z`}),(0,x.jsx)(`path`,{d:`m9 12 2 2 4-4`})]}),(0,x.jsx)(`span`,{className:`composer-tool-label`,children:t.privacy.label})]})]}),!t.modes&&g(`dictation`)&&(0,x.jsx)(na,{text:a,onText:d,onProblem:P}),a.length>16e3&&(0,x.jsxs)(`span`,{className:`composer-count`,children:[a.length.toLocaleString(),` / `,ya.toLocaleString()]})]}),(0,x.jsxs)(`div`,{className:`composer-send`,children:[t.modes&&g(`dictation`)&&(0,x.jsx)(na,{text:a,onText:d,onProblem:P}),t.onStop&&((t.locked||t.queueing)&&!U&&!((W||Oe)&&a.trim())||!a.trim()&&!N.length)?(0,x.jsx)(`button`,{type:`button`,className:`send send-stop`,onClick:t.onStop,"aria-label":`Stop`,title:`Stop this job`,children:(0,x.jsx)(`svg`,{width:`18`,height:`18`,viewBox:`0 0 18 18`,"aria-hidden":`true`,children:(0,x.jsx)(`rect`,{x:`4`,y:`4`,width:`10`,height:`10`,rx:`2.5`,fill:`currentColor`})})}):t.modes&&g(`talk`)&&!a.trim()&&!N.length?(0,x.jsx)(`button`,{type:`button`,className:`send send-talk`,style:{"--talk":t.accent??`#C08A6A`},"aria-label":`Talk to my AI employee`,title:`Talking out loud isn't on the website yet`,disabled:!0,children:(0,x.jsx)(e,{name:`wave`,size:14,stroke:2})}):(0,x.jsxs)(x.Fragment,{children:[t.modes&&a.trim()&&(0,x.jsxs)(`span`,{className:`composer-hint`,children:[(0,x.jsx)(e,{name:`shiftKey`,size:14,stroke:1.5}),(0,x.jsx)(e,{name:`enterKey`,size:14,stroke:1.5}),(0,x.jsx)(`span`,{className:`sr-only`,children:`Shift and Enter`}),` to add a new line`]}),(0,x.jsx)(`button`,{type:`submit`,className:`send${!a.trim()&&!N.length?` send-empty`:``}`,style:{"--talk":t.accent??`#C08A6A`},disabled:!ke||G,"aria-label":`Send`,children:(0,x.jsx)(e,{name:`arrowUp`,size:16,stroke:2})})]})]})]}),W&&H.length>0&&(0,x.jsx)(`ul`,{className:`composer-queue`,"aria-label":`Messages waiting to go`,children:(0,x.jsx)(`li`,{className:`composer-queued-hint`,children:`Files go once the reply is done.`})})]})}function Ta(e){let t=e.type.startsWith(`image/`),n=e.onOpen;return(0,x.jsxs)(`div`,{className:`attach-chip${e.error?` failed`:``}${n?` openable`:``}`,children:[n&&(0,x.jsx)(`button`,{type:`button`,className:`attach-open`,"aria-label":`Open ${e.name}`,onClick:n}),e.preview?(0,x.jsx)(`img`,{className:`attach-thumb`,src:e.preview,alt:``}):(0,x.jsx)(Ea,{image:t}),(0,x.jsxs)(`span`,{className:`attach-text`,children:[(0,x.jsx)(`span`,{className:`attach-name`,title:e.name,children:e.name}),(0,x.jsx)(`span`,{className:`attach-detail`,role:e.error?`alert`:void 0,children:e.error??(e.uploading?`Uploading…`:Ca(e.size))})]}),e.onRemove&&(0,x.jsx)(`button`,{type:`button`,className:`attach-remove`,"aria-label":`Remove ${e.name}`,onClick:e.onRemove,children:`×`})]})}function Ea({image:e}){return(0,x.jsx)(`svg`,{className:`attach-glyph`,width:`18`,height:`18`,viewBox:`0 0 18 18`,"aria-hidden":`true`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.4`,strokeLinecap:`round`,strokeLinejoin:`round`,children:e?(0,x.jsxs)(x.Fragment,{children:[(0,x.jsx)(`rect`,{x:`2.5`,y:`3.5`,width:`13`,height:`11`,rx:`2.5`}),(0,x.jsx)(`path`,{d:`M3.5 12.5 7 9l2.5 2.5L12 9l2.5 2.5`})]}):(0,x.jsxs)(x.Fragment,{children:[(0,x.jsx)(`path`,{d:`M5 2.5h5.5L14 6v9.5H5z`}),(0,x.jsx)(`path`,{d:`M10.5 2.5V6H14M7 9.5h4M7 12h4`})]})})}function Da(e){return(0,x.jsx)(`div`,{className:`segmented`,role:`radiogroup`,"aria-label":e.label,"aria-busy":e.disabled||void 0,style:e.disabled?{opacity:.6}:void 0,children:e.options.map(t=>(0,x.jsxs)(`button`,{type:`button`,role:`radio`,disabled:e.disabled,"aria-checked":t.value===e.value,className:t.value===e.value?`on`:``,onClick:()=>e.onChange(t.value),children:[t.value===e.value&&(0,x.jsx)(r.span,{layoutId:`${e.id}-pill`,className:`segmented-pill`,transition:da}),(0,x.jsx)(`span`,{className:`segmented-label`,children:t.label})]},t.value))})}function Oa({name:e,size:t=28}){return(0,x.jsx)(`span`,{className:`avatar`,style:{width:t,height:t,fontSize:t*.43},"aria-hidden":`true`,children:(e.trim()[0]??`?`).toUpperCase()})}export{w as _,wa as a,Da as c,oa as d,Vi as f,ne as g,T as h,ga as i,ma as l,te as m,Ta as n,pa as o,zi as p,Oa as r,da as s,ha as t,sa as u,E as v};