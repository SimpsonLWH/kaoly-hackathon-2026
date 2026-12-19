import{P as e,n as t,x as n}from"./index-DsPD8MGO.js";var r=e(n(),1),i=t(),a={fur:.4,flow:.2,ballSize:.7,spikeSize:1.3,waveLength:.6,spins:2,chin:.45,glow:.7,soft:.5},o=.45,s=.3,c=.1,l={height:.92,width:1.15},u=[[.74,.6,.8],[.74,.4,.62],[.94,.36,.5],[.96,.4,.4],[.97,.55,.22],[1,.9,.12]],d=[.97,.5,.13],f=[1,.86,.25],p=[{x:0,depth:.03,radius:.05,color:d},{x:-.25,depth:.03,radius:.035,color:f},{x:.25,depth:.03,radius:.035,color:f},{x:0,depth:.11,radius:.085,color:d},{x:-.62,depth:.21,radius:.12,color:[.64,.55,.84]},{x:.77,depth:.22,radius:.11,color:[.72,.64,.88]},{x:.3,depth:.25,radius:.085,color:[.8,.76,.42]},{x:-.53,depth:.33,radius:.13,color:[.5,.62,.86]},{x:.3,depth:.35,radius:.12,color:[.56,.82,.62]},{x:0,depth:.47,radius:.16,color:[.5,.82,.86]}],m=.34,h={centre:{x:0,y:0},radius:.125,spikeGap:.045,spikeHeight:.2,pace:.78,ease:7,landing:6,spinPace:.6,spinLanding:5,wobbleHz:2.3,wobbleDamping:.17,wobblePush:.55,stirPush:.07,waveKnock:2.2,wavePace:[.8,1.5],waveGap:.2,eyeReach:.64,eyeRise:.2},g=.11,_={shut:30,open:12},ee={x:.108,y:.048},te=.035,ne=.06,re={x:.03,y:.022},ie={swing:24,slide:.2,wander:.1},ae={hz:3.1,damping:.3,kick:9},oe=.5,se=.35,ce=1.15,le=.022,ue=.5,v=.6,de=.155,y=[`calm`,`warm`,`curious`,`unsure`,`delighted`,`startled`,`angry`,`deflated`,`docile`,`disdainful`,`neutral`];function fe(e,t){let[n,r,i]=e,a=.299*n+.587*r+.114*i,o=.596*n-.274*r-.322*i,s=.211*n-.523*r+.312*i,c=t*Math.PI/180,l=Math.cos(c)*o-Math.sin(c)*s,u=Math.sin(c)*o+Math.cos(c)*s,d=e=>Math.min(1,Math.max(0,e));return[d(a+.956*l+.621*u),d(a-.272*l-.647*u),d(a-1.106*l+1.703*u)]}var pe=[0,0,0,0,1,1,1,2,2,2],me=[0,.12,.12,-.04,0,.1,-.08,.06,-.06,0];function b(e,t,n){let r=[e,t,n];return pe.flatMap((e,t)=>r[e].map(e=>Math.min(1,Math.max(0,e+me[t]))))}var x={eyeWide:1,eyeTall:1,eyeTilt:0,eyeSize:1,uneven:0,lidTop:2,lidTopLean:0,lidBottom:2,lidBottomLean:0,glow:1,gazeX:0,gazeY:0},S={headWide:1,headTall:1,shoulders:1,chin:0,sag:0,lift:0,nod:0,roll:0,lean:0,sprout:0,sproutAt:0,sproutSpread:.3,sproutTall:.08,sproutFat:.02,sproutBud:0,sproutBeat:4,sproutDroop:0,sproutCount:7,sproutUp:0,sproutJolt:0,fur:.5,furPace:.6,furLength:.6,furUp:0,furRag:1,furFine:1,furOften:.8,flowX:.5,flowY:.5,swirl:.2,flowPace:1,hue:0,hueTake:1,bounce:0,dart:0,tremble:0,pop:0},he={calm:{...x,...S,ramp:[.2,.3,.78,.22,.42,.9,.26,.55,.96,.36,.68,.98,.5,.8,.99,.68,.9,1],body:b([.55,.8,.98],[.36,.56,.94],[.34,.4,.86]),fur:.5,furPace:.6,furLength:.6},warm:{...x,...S,ramp:u.flat(),body:p.flatMap(e=>[...e.color]),eyeWide:1.18,eyeTilt:-19,eyeSize:1.12,lidBottom:.3,lidBottomLean:.2,headWide:1.05,headTall:.98,chin:.25,shoulders:1.02,sag:.012,nod:.04,roll:.06,lean:.02,pop:-.5,fur:.4,furPace:.4,furRag:.6,furFine:1.1,furOften:.5,furLength:.9,flowX:.2,flowY:.7,swirl:.3},curious:{...x,...S,ramp:[.72,.55,.96,.55,.55,.98,.4,.7,.98,.34,.86,.9,.46,.92,.7,.76,.96,.45],body:b([.6,.94,.58],[.4,.78,.94],[.62,.56,.96]),eyeWide:1.05,eyeTall:1.14,eyeTilt:-13,eyeSize:1.1,uneven:.32,headTall:1.04,shoulders:.97,sag:-.008,lift:.01,nod:.03,roll:.24,lean:.04,pop:.5,fur:.9,furPace:1.1,furFine:.9,furOften:.7,furLength:.35,flowX:1.6,flowY:.3,swirl:.3},unsure:{...x,...S,ramp:[.74,.73,.8,.69,.66,.82,.66,.7,.78,.68,.77,.71,.74,.81,.64,.82,.83,.6],body:b([.76,.8,.64],[.68,.7,.8],[.64,.66,.84]),eyeTall:.96,eyeTilt:-21,uneven:.12,lidTop:.7,lidTopLean:-.3,headWide:.98,headTall:.98,chin:.1,shoulders:.94,sag:.02,lift:-.01,nod:.03,roll:-.09,lean:-.02,dart:1,pop:-.3,fur:.8,furPace:.9,furRag:3,furFine:.9,furOften:.9,furLength:.22,flowX:-.6,flowY:.2,swirl:.9},delighted:{...x,...S,ramp:[1,.56,.76,1,.45,.6,1,.5,.4,1,.66,.25,1,.83,.2,1,.95,.36],body:b([1,.86,.26],[1,.58,.36],[1,.48,.66]),eyeWide:1.25,eyeTall:1.1,eyeTilt:-25,eyeSize:1.28,lidBottom:.05,lidBottomLean:.3,headWide:1.1,headTall:1.02,chin:.4,shoulders:1.04,sag:-.03,lift:.02,nod:-.04,lean:.05,bounce:1,pop:1,fur:1.2,furPace:1.4,furRag:1.2,furFine:1.1,furOften:1,furLength:.7,furUp:1,flowX:.8,flowY:1.4,swirl:1.2},startled:{...x,...S,ramp:[.96,.98,1,.8,.93,1,.7,.9,.98,.8,.95,.86,.95,.97,.7,1,.95,.56],body:b([.96,.96,.7],[.76,.92,.96],[.86,.9,1]),eyeWide:1.08,eyeTall:1.24,eyeTilt:-25,eyeSize:1.5,headWide:.93,headTall:1.15,shoulders:.9,sag:-.05,lift:.03,nod:-.06,lean:-.03,sprout:1,sproutSpread:.2,sproutTall:.07,sproutFat:.024,sproutBeat:26,pop:1.6,sproutJolt:1,fur:1.7,furPace:2.6,furRag:2.6,furFine:.8,furOften:1,furLength:.3,furUp:1,flowX:0,flowY:3,swirl:.2},angry:{...x,...S,ramp:[1,.8,.26,1,.5,.15,.98,.28,.12,.9,.14,.14,.79,.08,.2,.62,.05,.22],body:b([.8,.1,.16],[.93,.24,.12],[.6,.06,.24]),eyeWide:1.15,eyeTall:1.05,eyeTilt:-25,eyeSize:1.3,lidTop:.42,lidTopLean:.42,lidBottom:2,headWide:1.14,headTall:.94,chin:.55,shoulders:1.06,sag:-.045,lift:-.02,nod:.1,lean:.05,tremble:.5,pop:-1,sprout:1,sproutSpread:.8,sproutTall:.03,sproutFat:.009,sproutCount:13,sproutBud:0,sproutBeat:9,sproutUp:1,fur:1.8,furPace:2.2,furRag:1.6,furFine:1.5,furOften:1,furLength:.5,furUp:1,flowX:0,flowY:2.4,swirl:.15,hueTake:.38},deflated:{...x,...S,ramp:[.5,.56,.7,.46,.52,.68,.42,.5,.66,.42,.52,.62,.46,.56,.6,.52,.6,.6],body:b([.5,.58,.6],[.44,.5,.64],[.4,.44,.6]),eyeWide:1.1,eyeTall:.8,eyeTilt:5,eyeSize:.95,lidTop:.3,lidTopLean:-.4,gazeY:-.9,headWide:.97,headTall:.94,chin:.5,shoulders:.88,sag:.06,lift:-.045,nod:.2,roll:.1,lean:-.04,sproutCount:3,sprout:1,sproutAt:3.1416,sproutSpread:.34,sproutTall:.008,sproutFat:.012,sproutBud:.016,sproutBeat:1.3,pop:-.8,fur:.25,furPace:.3,furRag:.5,furFine:1.3,furOften:.1,furLength:.8,furUp:-1,flowX:0,flowY:-.5,swirl:0},docile:{...x,...S,ramp:[.3,.68,.52,.36,.74,.54,.45,.8,.56,.56,.86,.6,.68,.9,.66,.8,.95,.74],body:b([.72,.92,.68],[.44,.78,.58],[.34,.66,.56]),eyeTall:.84,eyeSize:.85,gazeY:.45,headWide:.99,headTall:.98,chin:.2,shoulders:.95,sag:.018,lift:-.012,nod:.12,lean:-.03,pop:-.3,fur:.35,furPace:.35,furRag:.4,furFine:1.1,furOften:.4,furLength:1.1,flowX:.15,flowY:.3,swirl:.1},disdainful:{...x,...S,ramp:[.36,.22,.58,.44,.23,.6,.53,.25,.62,.62,.3,.64,.7,.4,.7,.78,.54,.8],body:b([.72,.46,.74],[.5,.26,.62],[.36,.22,.52]),eyeWide:1.2,eyeTilt:-15,eyeSize:1.05,lidTop:.15,gazeY:-.3,headTall:1.02,chin:.1,shoulders:1.03,lift:.012,nod:-.1,lean:-.02,pop:.3,fur:.6,furPace:.35,furRag:.3,furFine:1.2,furOften:.2,furLength:.5,furUp:-1,flowX:0,flowY:-.25,swirl:.05},neutral:{...x,...S,ramp:[.72,.64,.46,.76,.68,.5,.8,.73,.54,.84,.78,.59,.88,.83,.65,.92,.88,.72],body:b([.9,.85,.66],[.82,.75,.56],[.74,.66,.5]),eyeWide:1.19,eyeSize:1.05,fur:.5,furPace:.7,furRag:.8,furOften:.6,furLength:.6,flowX:.4,flowY:.4,swirl:.15,hueTake:1.4}};function ge(e){return{...e,ramp:[...e.ramp],body:[...e.body]}}function _e(e,t){for(let n of Object.keys(e)){let r=e[n];if(typeof r==`number`)t[n]=r;else{let e=t[n];for(let t=0;t<r.length;t++)e[t]=r[t]}}return t}var C=[`headWide`,`headTall`,`shoulders`,`chin`,`sag`,`lift`,`nod`,`roll`,`lean`,`eyeWide`,`eyeTall`,`eyeTilt`,`eyeSize`,`uneven`,`lidTop`,`lidTopLean`,`lidBottom`,`lidBottomLean`],ve=new WeakMap,ye=[`ramp`,`body`],be=new Set([`eyeWide`,`eyeTall`,`eyeTilt`,`eyeSize`,`uneven`,`lidTop`,`lidTopLean`,`lidBottom`,`lidBottomLean`,`gazeX`,`gazeY`]),xe=new WeakMap,w={settle:4.74,eyes:1.5,shapes:1.15,colours:.8,shapeDamping:.7,over:.7,least:.2,most:2};function T(e,t,n,r,i,a,o){let s=a/o;for(let a=0;a<o;a++)t=(t+r*r*(n-e)*s)/(1+2*i*r*s),e+=t*s;return[e,t]}function Se(e,t,n,r){if(n<=0)return;let i=w.settle/Math.max(.05,r),a=ve.get(e);a||ve.set(e,a={});let o=Math.max(1,Math.ceil(n*240));for(let r of Object.keys(t)){let s=t[r],c=e[r];if(typeof s!=`number`||c===void 0||c===s&&!a[r])continue;let l=C.includes(r)&&!be.has(r),u=i*(be.has(r)?w.eyes:l?w.shapes:1),[d,f]=T(c,a[r]??0,s,u,l?w.shapeDamping:1,n,o);e[r]=d,a[r]=f}}function Ce(e,t,n,r){if(n<=0)return;Se(e,t,n,r);let i=w.settle/Math.max(.05,r),a=Math.max(1,Math.ceil(n*240)),o=xe.get(e);o||xe.set(e,o={ramp:[],body:[]});for(let r of ye){let s=e[r],c=t[r];for(let e=0;e<c.length;e++){let[t,l]=T(s[e],o[r][e]??0,c[e],i*w.colours,1,n,a);s[e]=t,o[r][e]=l}}}function we(e,t){_e(t,e),ve.delete(e),xe.delete(e)}function Te(e,t){Object.assign(e,t),ve.delete(e)}function Ee(e,t,n,r,i=0){for(let a=0;a<e.length;a+=3){let o=a/3,s=i+n*(Math.sin(t*.47+o*1.3)+.6*Math.sin(t*.83+o*2.9)),[c,l,u]=fe([e[a],e[a+1],e[a+2]],s);r[a]=c,r[a+1]=l,r[a+2]=u}return r}var E=[`up-nod`,`hard-nod`,`soft-nod`,`small-beat`,`eye-lead`,`body-lift`,`reverse`,`gap`,`hold`,`take`,`shake`,`tilt`,`look-away`,`glance`,`lean-in`],D=[`soft-nod`,`tilt`,`shake`,`glance`];function De(e,t){return e===`speaking`||e===`listening`&&t!==void 0&&D.includes(t)}var O=[`nod`,`lift`,`roll`,`turn`,`gazeX`,`gazeY`,`wide`,`squint`,`sag`,`lean`,`sway`,`pause`,`push`],k=new Set([`roll`,`turn`,`gazeX`,`sway`]),A={nod:`head`,lift:`head`,roll:`head`,turn:`head`,gazeX:`eyes`,gazeY:`eyes`,wide:`eyes`,squint:`eyes`,sag:`body`,lean:`body`,sway:`body`,pause:null,push:null},j={nod:.065,lift:.01,roll:.05,turn:.3,gazeX:1,gazeY:1,wide:1,squint:1,sag:.014,lean:.012,sway:.012,pause:1,push:1},M={fps:24,hz:4.5,settle:2.2,fastest:20,sizeHigh:.8,sizeSad:.4,fasterHigh:1,slowerLow:.4,sizeSpread:.12,lengthSpread:.1,wideSize:.2,wideTall:.08,wideLids:.5,squint:.5,squintTall:.12,squintSize:.06,squintAhead:.06,squintHold:2,squintHz:5,squintDamping:1.25,squintBack:3,blinkAfter:6,flowPush:3,pushHz:7,pushBack:1.8,pushFrames:3,gazeMost:[1.2,2],wideMost:[1,1.6],squintMost:[1,1.5],turnMost:[.6,1],rest:1e-4,step:1/240},N={hz:2,damping:.5,nod:.5,lift:.5,sag:.25,roll:.5,turn:.5,sway:.5,colour:.12,swirl:.6,colourMost:[.25,.5],fur:.2,furMost:[.5,1],furLeast:[.25,.5],front:.08,frontMost:[.2,.35],rest:1e-4},P={hz:6,headHz:2.2,headDamping:.6,phraseHz:.9,breath:.5,fur:.14,push:.7,nod:.012,drop:.0015,rise:.004,shoulders:.004,lean:.006,roll:.02,babble:{syllables:4.6,phrases:[2.3,1.4,3.1],breaths:[.6,.55,.8]}},F=2.6,I=M.settle,L={"up-nod":{evokes:`Lift, openness, a bright or asking tone.`,why:`Richard Williams's up accent. Graf 2002 found a small dip then a rise at the start of most sentences (one speaker). The asking tone is an inference.`,when:`The first stress of a sentence. Questions.`,lag:{eyes:0,head:2,body:4},stroke:{at:4,way:-1},beat:8.5,weight:2,rest:1,moves:{gazeY:[{at:0,to:.5},{at:11,to:0}],nod:[{at:0,to:.35,hz:3},{at:4,to:-1},{at:8.5,to:0,hz:F}],lift:[{at:0,to:-.3,hz:3},{at:4,to:1},{at:8.5,to:0,hz:F}],roll:[{at:4,to:.35},{at:8.5,to:0,hz:F}],sag:[{at:4,to:-.4},{at:8.5,to:0,hz:I}]}},"hard-nod":{evokes:`Force and certainty.`,why:`Williams's hard accent. Kelly: the biggest move of a line lands on its operative word.`,when:`Once a line at most, on the word that matters most. High-arousal lines.`,lag:{eyes:0,head:2,body:3},stroke:{at:4,way:1},beat:8,weight:1.5,rest:1,blink:.5,moves:{gazeY:[{at:0,to:-.5},{at:10,to:0}],nod:[{at:0,to:-.15,hz:3},{at:4,to:1,hz:3.4,damping:.5},{at:9,to:0,hz:3}],lift:[{at:0,to:.15,hz:3},{at:4,to:-.8,hz:3.4,damping:.5},{at:9,to:0,hz:3}],sag:[{at:4,to:.5},{at:9,to:0,hz:I}]}},"soft-nod":{evokes:`Gentleness, agreement, thought.`,why:`Williams's soft accent. Thomas and Johnston: the same head move played slowly reads as thoughtful.`,when:`Mid-phrase, where the line keeps flowing. Calm, warm and deflated lines.`,lag:{eyes:0,head:3,body:5},stroke:{at:4,way:1},beat:9.15,turns:!0,weight:2,rest:1,moves:{gazeY:[{at:0,to:-.3,hz:3},{at:12,to:0,hz:1.5}],nod:[{at:0,to:-.1,hz:2.5},{at:4,to:.7,hz:3.2},{at:9.1,to:0,hz:2.5}],lift:[{at:0,to:.1,hz:2.5},{at:4,to:-.5,hz:3.2},{at:9.1,to:0,hz:2.5}],roll:[{at:4,to:.4,hz:3.2},{at:9.1,to:0,hz:2.5}],turn:[{at:4,to:.25,hz:3.2},{at:9.1,to:0,hz:2.5}],sag:[{at:4,to:.3,hz:2},{at:9.1,to:0,hz:1.6}]}},"small-beat":{evokes:`Rhythm, keeping time, no emphasis.`,why:`Kelly: lesser stresses get a small head move. Graf 2002: about 40% of accents carry a clear nod.`,when:`The other stressed words in a line.`,lag:{eyes:0,head:1.5,body:3},stroke:{at:0,way:1},beat:3,weight:3,rest:1,moves:{nod:[{at:0,to:.4,hz:5},{at:3,to:0,hz:3.6}],lift:[{at:0,to:-.3,hz:5},{at:3,to:0,hz:3.6}],turn:[{at:0,to:.3,hz:5},{at:3,to:0,hz:3.6}]}},"eye-lead":{evokes:`Thought. It decided before it moved.`,why:`Lasseter 1994: lead with the eyes. The Disney gaze robot.`,when:`The start of a line or a change of thought.`,lag:{eyes:0,head:3,body:5},stroke:{at:0,way:1},beat:4.5,weight:1.5,rest:1,moves:{gazeY:[{at:0,to:-1},{at:9,to:0,hz:3}],gazeX:[{at:0,to:.5},{at:9,to:0,hz:3}],turn:[{at:0,to:.45},{at:4.5,to:0,hz:F}],nod:[{at:0,to:.7},{at:4.5,to:0,hz:F}],lift:[{at:0,to:-.5},{at:4.5,to:0,hz:F}],sag:[{at:0,to:.3},{at:4.5,to:0,hz:I}]}},"body-lift":{evokes:`A breath in, energy gathering.`,why:`Johnston note 7: the body lifts four frames before the word. Takayama 2011: showing forethought raised readability and appeal.`,when:`Just before the main word of an excited line.`,lag:{body:0,eyes:2,head:4},stroke:{at:0,way:-1},beat:5,weight:1.5,rest:1,moves:{sag:[{at:0,to:-1},{at:9,to:0,hz:I}],lean:[{at:0,to:1},{at:9,to:0,hz:I}],gazeY:[{at:0,to:.4},{at:7,to:0}],nod:[{at:0,to:-.6},{at:5,to:0,hz:I}],lift:[{at:0,to:.8},{at:5,to:0,hz:I}]}},reverse:{evokes:`A change of mind or attitude.`,why:`Larson and Kelly: the strongest tool for a big emotional turn.`,when:`The turn in a line. Once in a passage.`,lag:{body:0,eyes:1,head:3},stroke:{at:5,way:0},beat:8.5,weight:.7,rest:3,blink:.4,moves:{sway:[{at:0,to:-.5},{at:5,to:1},{at:24,to:0,hz:1}],gazeX:[{at:0,to:-.3},{at:5,to:.6},{at:14,to:0,hz:2}],roll:[{at:0,to:-.5},{at:5,to:1},{at:24,to:0,hz:1}],turn:[{at:0,to:-.4},{at:5,to:.8},{at:24,to:0,hz:1}]}},gap:{evokes:`Suspense, weight on the next word.`,why:`Kelly: a pause just before the climax.`,when:`Right before the single most important word.`,lag:{eyes:5,head:7,body:9},stroke:{at:0,way:-1},beat:4,weight:1,rest:2,moves:{pause:[{at:0,to:1,hz:8},{at:6,to:0,hz:5}],gazeY:[{at:0,to:.3},{at:5,to:0}],nod:[{at:0,to:-.35},{at:4,to:0,hz:I}],lift:[{at:0,to:.4},{at:4,to:0,hz:I}],sag:[{at:0,to:-.25},{at:4,to:0,hz:I}]}},hold:{evokes:`Sincerity. It lets the line land.`,why:`Kelly on pause. Lasseter 1994: a full stop looks dead, so one part keeps drifting.`,when:`After the line that matters most.`,lag:{eyes:0,head:0,body:0},stroke:null,beat:null,weight:.6,rest:3,moves:{pause:[{at:0,to:.85,hz:3},{at:20,to:0,hz:1.5}]}},take:{evokes:`Surprise.`,why:`A. Williams 2020: dip, snap to a wide extreme for two frames, settle.`,when:`A reaction to something unexpected. Rare.`,lag:{eyes:0,head:2,body:4},stroke:{at:4,way:-1},beat:8,weight:.4,rest:3,blink:.6,moves:{gazeY:[{at:0,to:-.5},{at:5,to:.4},{at:10,to:0}],wide:[{at:7,to:1,hz:8},{at:11,to:0,hz:2.5}],nod:[{at:0,to:.8},{at:4,to:-1,hz:8},{at:8,to:0,hz:2}],lift:[{at:0,to:-.7},{at:4,to:1.2,hz:8},{at:8,to:0,hz:2}],sag:[{at:0,to:.6},{at:3,to:-.8,hz:8},{at:7,to:0,hz:I}]}},shake:{evokes:`No. Also very, or not sure.`,why:`McClave 2000: speakers' head movements carry meaning, with patterns for intensification and for uncertain statements (abstract read). Kendon 2002 on the head shake, not read.`,when:`On the word that refuses or denies. On an intensifier.`,lag:{eyes:0,head:0,body:2},stroke:{at:0,way:0},beat:2.5,weight:.8,rest:2,moves:{turn:[{at:0,to:.7,hz:6},{at:2.5,to:-.7,hz:6},{at:5.5,to:.4,hz:6},{at:8.5,to:0,hz:3}],gazeX:[{at:0,to:-.25,hz:6},{at:2.5,to:.25,hz:6},{at:5.5,to:-.15,hz:6},{at:8.5,to:0,hz:3}],sway:[{at:0,to:-.2,hz:4},{at:2.5,to:.2,hz:4},{at:8.5,to:0,hz:I}]}},tilt:{evokes:`A question, doubt, or fondness.`,why:`Head tilts are reported to convey interest, uncertainty and questioning (a 2025 review of conversational head gestures, arXiv 2512.03636, snippet read). McClave 2000 links head movement to uncertain statements.`,when:`A question. A line it is not sure of. A fond line.`,lag:{eyes:0,head:1,body:3},stroke:{at:0,way:0},beat:6,weight:1,rest:2,moves:{roll:[{at:0,to:1,hz:3},{at:14,to:0,hz:1.6}],lift:[{at:0,to:.3,hz:3},{at:14,to:0,hz:1.6}],gazeY:[{at:0,to:.2},{at:12,to:0}],sway:[{at:0,to:-.35,hz:2.5},{at:14,to:0,hz:1.4}]}},"look-away":{evokes:`Thinking. Searching for the word.`,why:`Andrist 2013: speakers look away while they think, for about 3.5 seconds, starting before they speak. Lasseter 1994: the eyes lead the head.`,when:`Just before an answer. Mid-line, at a word it has to find.`,lag:{eyes:0,head:3,body:6},stroke:{at:0,way:0},beat:6,weight:.8,rest:3,moves:{gazeX:[{at:0,to:1},{at:16,to:0,hz:3}],gazeY:[{at:0,to:.6},{at:16,to:0,hz:3}],turn:[{at:0,to:.8,hz:2.6},{at:16,to:0,hz:2.2}],nod:[{at:0,to:-.3,hz:2.6},{at:16,to:0,hz:2.2}],roll:[{at:0,to:.3,hz:2.6},{at:16,to:0,hz:2}]}},glance:{evokes:`This one. That one. A place for each thing it names.`,why:`McClave, Kim, Tamer and Mileff 2007: the head takes a new position for each item of a list, in four languages (abstract read). McClave 2000: the head points to what is talked about.`,when:`Each item of a list. Each of two alternatives. A thing on the screen.`,lag:{eyes:0,head:2,body:4},stroke:{at:0,way:0},beat:4.5,weight:1,rest:0,moves:{gazeX:[{at:0,to:.8},{at:9,to:0,hz:3}],turn:[{at:0,to:.7},{at:10,to:0,hz:2.4}],nod:[{at:0,to:.25},{at:4.5,to:0,hz:F}],sway:[{at:0,to:.4,hz:3},{at:10,to:0,hz:1.8}]}},"lean-in":{evokes:`Interest, closeness, this matters.`,why:`Mehrabian's work on immediacy lists a forward lean as a cue of liking and interest (not read). Larson: the body commits before the word.`,when:`The word that matters in a warm or earnest line.`,lag:{head:0,eyes:1,body:2},stroke:{at:0,way:1},beat:6,weight:.8,rest:2,moves:{wide:[{at:0,to:.25,hz:4},{at:15,to:0,hz:1.6}],lean:[{at:0,to:1,hz:4},{at:16,to:0,hz:1.5}],sag:[{at:0,to:-.3,hz:4},{at:16,to:0,hz:1.5}],nod:[{at:0,to:.35,hz:4},{at:16,to:0,hz:1.6}],lift:[{at:0,to:-.2,hz:4},{at:16,to:0,hz:1.6}]}}},R=()=>({value:0,speed:0});function Oe(){let e={};for(let t of O)e[t]={value:0,speed:0,to:0,hz:M.settle,damping:1,due:[]};let t={};for(let e of E)t[e]=0;return{since:0,springs:e,way:{},side:-1,waits:t,trail:{x:0,y:0,vx:0,vy:0},swell:{value:0,speed:0},ripple:null,blink:null,voice:{level:0,amount:0,clock:0,quiet:P.breath,side:-1,quick:R(),head:R(),phrase:R(),tilt:R()}}}function ke(e,t=Math.random,n=E){let r=n.filter(t=>e.waits[t]===0),i=t()*r.reduce((e,t)=>e+L[t].weight,0);for(let e of r)if(i-=L[e].weight,i<0)return e;return r[r.length-1]}function Ae({pleasure:e,arousal:t}){let n=e=>Math.min(1,Math.max(-1,e)),r=Math.max(0,n(t)),i=Math.max(0,-n(t)),a=i*Math.max(0,-n(e));return{size:1+M.sizeHigh*r+M.sizeSad*a,speed:(1+M.fasterHigh*r)/(1+M.slowerLow*i)}}var je=(e,t=1)=>Ae(e).speed*Math.min(4,Math.max(.25,t));function Me(e,t,n=1){let r=L[e];return r.stroke?r.stroke.at/je(t,n)/M.fps:0}function Ne(e,t,n=1){return L[e].lag.head/M.fps+Me(e,t,n)}function z(e,t,n,r=Math.random,i=1,a=0,o={}){let s=Math.max(0,o.size??1);if(!(i>0)||!(s>0))return!1;let c=L[t],l=e=>r?1+e*(2*r()-1):1,u=Ae(n).size*s*l(M.sizeSpread),d=l(M.lengthSpread)/je(n,o.speed),f=a===`preparation`?(c.stroke?.at??0)*d/M.fps:a,p=1;Object.keys(c.moves).some(e=>k.has(e))&&(p=e.side=o.side??-e.side);let m=1;c.turns&&(m=-(e.way[t]??-1),e.way[t]=m),e.since=0;let h=(e,t)=>e/M.fps+Math.max(0,t*d/M.fps-f),g=c.beat===null?null:h(c.lag.head,c.beat);e.ripple=g===null||!c.stroke?null:{from:h(c.lag.head,c.stroke.at),at:g,up:-c.stroke.way*m,across:c.stroke.way===0?p:0,speed:1/d},e.blink=g!==null&&c.blink&&r&&r()<c.blink?g+M.blinkAfter*d/M.fps:null;for(let t of O){let n=e.springs[t];if(t===`squint`){let e=c.stroke,t=e?Math.abs(c.moves.nod?.find(t=>t.at===e.at)?.to??0):0;if(!e||g===null||e.way===0||c.moves.wide||t===0){n.due=[{time:0,to:0,hz:M.settle,damping:1}];continue}n.due=[{time:Math.max(0,h(c.lag.head,e.at)-M.squintAhead),to:-e.way*m*t*M.squint*u*Math.sqrt(i),hz:M.squintHz/d,damping:M.squintDamping},{time:h(c.lag.head,(c.beat??0)+M.squintHold),to:0,hz:M.squintBack/d,damping:1}];continue}if(t===`push`){let e=g;n.due=e===null?[{time:0,to:0,hz:M.pushBack,damping:1}]:[{time:e,to:u,hz:M.pushHz,damping:1},{time:e+M.pushFrames*d/M.fps,to:0,hz:M.pushBack,damping:1}];continue}let r=c.moves[t];if(!r){n.due=[{time:0,to:0,hz:M.settle,damping:1}];continue}let a=A[t],o=a?c.lag[a]:0,s=a===`eyes`?Math.sqrt(i):i,l=j[t]*(t===`pause`?1:u*(k.has(t)?p:m)*s);n.due=r.filter((e,t)=>t===r.length-1||r[t+1].at*d/M.fps>f).map(e=>({time:h(o,e.at),to:e.to*l,hz:Math.min(M.fastest,(e.hz??M.hz)/d),damping:e.damping??1}))}for(let t of E)e.waits[t]=Math.max(0,e.waits[t]-1);return e.waits[t]=c.rest,!0}function Pe(e,t,n,r,i,a={},o=Math.random){if(!i||!(i>0))return void z(e,n,r,o,1,`preparation`,a);let s=Ne(n,r,a.speed);if(i>=s)return void t.push({name:n,options:a,wait:i-s});z(e,n,r,o,1,Math.min(Me(n,r,a.speed),s-i),a)}function Fe(e,t,n,r,i=Math.random){for(let a=0;a<t.length;a++){let o=t[a];o.wait-=r,o.wait>0||(t.splice(a--,1),z(e,o.name,n,i,1,-o.wait,o.options))}}function B(e){let t=e.ripple;return t?{wait:t.at-e.since,begun:e.since>=t.from,up:t.up,across:t.across,speed:t.speed}:null}function Ie(e){e.ripple=null}function Le(e){return e.blink===null||e.since<e.blink?!1:(e.blink=null,!0)}function Re(e,t,n){e.voice.level=t===null?null:Math.min(1,Math.max(0,t)),e.voice.amount=Math.max(0,n)}function ze(e){let{syllables:t,phrases:n,breaths:r}=P.babble,i=e%(n.reduce((e,t)=>e+t,0)+r.reduce((e,t)=>e+t,0)),a=0;for(;i>=n[a]+r[a];)i-=n[a]+r[a++];if(i>=n[a])return 0;let o=.5-.5*Math.cos(2*Math.PI*t*i);return(.75+.25*Math.sin(1.7*e))*(.4+.6*o)}function V(e,t,n,r,i){let a=2*Math.PI*n;e.speed=(e.speed+a*a*(t-e.value)*i)/(1+2*r*a*i),e.value+=e.speed*i}function H(e){let{head:t,phrase:n,tilt:r}=e.voice;return{nod:P.nod*t.value,lift:P.rise*n.value-P.drop*t.value,roll:P.roll*r.value}}function Be(e){e.ripple=null,e.blink=null,e.voice.level=0;for(let t of O){let n=e.springs[t];(n.due.length||n.to!==0)&&(n.due=[],n.to=0,n.hz=M.settle,n.damping=1)}}function Ve(e){Be(e);for(let t of O)e.springs[t].value=e.springs[t].speed=0;e.trail.x=e.trail.y=e.trail.vx=e.trail.vy=0,e.swell.value=e.swell.speed=0;let t=e.voice;for(let e of[t.quick,t.head,t.phrase,t.tilt])e.value=e.speed=0;t.quiet=P.breath}function He(e){let t=e.springs,n=H(e);return{down:N.nod*(t.nod.value+n.nod)/j.nod-N.lift*(t.lift.value+n.lift)/j.lift+N.sag*t.sag.value/j.sag,across:N.roll*(t.roll.value+n.roll)/j.roll+N.turn*t.turn.value/j.turn+N.sway*t.sway.value/j.sway}}function Ue(e,t){if(t<=0)return;let n=Math.ceil(t/M.step),r=t/n;for(let t=0;t<n;t++){e.since+=r;for(let t of O){let n=e.springs[t];for(;n.due.length&&n.due[0].time<=e.since;){let e=n.due.shift();n.to=e.to,n.hz=e.hz,n.damping=e.damping}let i=2*Math.PI*n.hz;n.speed=(n.speed+i*i*(n.to-n.value)*r)/(1+2*n.damping*i*r),n.value+=n.speed*r}let t=e.voice;t.clock+=r;let n=t.level===null?ze(t.clock):t.level;n>0?(t.quiet>=P.breath&&(t.side=-t.side),t.quiet=0):t.quiet+=r;let i=t.quiet<P.breath?t.amount:0;V(t.quick,n*t.amount,P.hz,1,r),V(t.head,n*t.amount,P.headHz,P.headDamping,r),V(t.phrase,i,P.phraseHz,1,r),V(t.tilt,i*t.side,P.phraseHz,1,r);let{down:a,across:o}=He(e),s=e.trail,c=2*Math.PI*N.hz;s.vx=(s.vx+c*c*(o-s.x)*r)/(1+2*N.damping*c*r),s.vy=(s.vy+c*c*(a-s.y)*r)/(1+2*N.damping*c*r),s.x+=s.vx*r,s.y+=s.vy*r;let l=e.swell;l.speed=(l.speed+c*c*(Math.sqrt(a*a+o*o)-l.value)*r)/(1+2*N.damping*c*r),l.value+=l.speed*r}for(let t of O){let n=e.springs[t],r=M.rest*j[t];!n.due.length&&n.to===0&&Math.abs(n.value)<r&&Math.abs(n.speed)<10*r&&(n.value=n.speed=0)}let i=e.voice;if(i.level===0&&i.quiet>=P.breath)for(let e of[i.quick,i.head,i.phrase,i.tilt])Math.abs(e.value)<M.rest&&Math.abs(e.speed)<10*M.rest&&(e.value=e.speed=0);let{down:a,across:o}=He(e),s=e.trail;a===0&&o===0&&Math.max(Math.abs(s.x),Math.abs(s.y))<N.rest&&Math.max(Math.abs(s.vx),Math.abs(s.vy))<10*N.rest&&(s.x=s.y=s.vx=s.vy=0);let c=e.swell;a===0&&o===0&&Math.abs(c.value)<N.rest&&Math.abs(c.speed)<10*N.rest&&(c.value=c.speed=0)}var We=()=>({flowX:0,flowY:0,swirl:0,fur:1,slideX:0,slideY:0});function Ge(e,t){let{x:n,y:r}=e.trail,i=Math.hypot(n,r),a=(e,t)=>i>0?U(e*i,t)/i:e,o=a(N.colour,N.colourMost),s=a(N.front,N.frontMost);t.flowX=o*n,t.flowY=-o*r,t.swirl=N.swirl*t.flowY;let c=N.fur*e.swell.value;return t.fur=(1+U(c,c<0?N.furLeast:N.furMost))*(1+P.fur*Math.max(0,e.voice.quick.value)),t.slideX=s*n,t.slideY=-s*r,t}var Ke=e=>Math.min(1,Math.max(0,e.springs.pause.value)),qe=e=>M.flowPush*Math.max(0,e.springs.push.value)+P.push*Math.max(0,e.voice.quick.value);function Je(e,t){let n=Math.max(1,Math.abs(t));return U(t+U(e.springs.turn.value,M.turnMost),[n,n+.2])}var Ye=e=>e.springs.sway.value;function U(e,[t,n]){let r=Math.abs(e);return r<=t?e:Math.sign(e)*(t+(n-t)*Math.tanh((r-t)/(n-t)))}function Xe(e,t,n){_e(e,n);let r=t.springs,i=U(r.wide.value,M.wideMost),a=U(r.squint.value,M.squintMost),o=H(t);return n.nod+=r.nod.value+o.nod,n.lift+=r.lift.value+o.lift,n.roll+=r.roll.value+o.roll,n.gazeX+=U(r.gazeX.value,M.gazeMost),n.gazeY+=U(r.gazeY.value,M.gazeMost),n.eyeSize*=(1+M.wideSize*i)*(1+M.squintSize*a),n.eyeTall*=(1+M.wideTall*i)*(1+M.squintTall*a),n.lidTop+=M.wideLids*i,n.lidBottom+=M.wideLids*i,n.sag+=r.sag.value-P.shoulders*t.voice.phrase.value,n.lean+=r.lean.value+P.lean*t.voice.phrase.value,n}var Ze=[`idle`,`listening`,`thinking`,`speaking`,`working`],Qe=[`eyeTilt`,`gazeX`,`gazeY`,`nod`,`roll`,`lean`,`lift`,`sag`,`swirl`],W=[`eyeWide`,`eyeTall`,`eyeSize`,`glow`,`shoulders`],$e=[`fur`,`furPace`,`furRag`,`furFine`,`furLength`],et={idle:null,listening:{hue:40,flow:.4,add:{eyeTilt:-15,nod:.07,lean:.07,lift:.01,sag:-.008},times:{eyeWide:1.08,eyeTall:1.14,eyeSize:1.2,shoulders:.98},waves:{fur:1.35,furPace:.3}},thinking:{hue:-40,flow:1.5,add:{eyeTilt:-11,gazeX:.9,gazeY:1.3,nod:-.1,roll:.1,swirl:.5},times:{eyeSize:.96,shoulders:.98},waves:{fur:.8,furPace:1.6,furLength:.6}},speaking:{hue:-20,flow:2.5,add:{nod:.02,lean:.03,lift:.006},times:{eyeTall:1.05,eyeSize:1.1,glow:1.4},waves:{fur:1.05,furPace:1.1}},working:null};function tt(e){let t=et[e],n={hue:t?.hue??0,flowPace:t?.flow??1};for(let e of Qe)n[e]=t?.add[e]??0;for(let e of W)n[e]=t?.times[e]??1;for(let e of $e)n[e]=t?.waves[e]??1;return n}var nt=Object.fromEntries(Ze.map(e=>[e,tt(e)]));function rt(e,t,n){_e(e,n);let r=typeof t==`string`?nt[t]:t;n.hue+=r.hue*n.hueTake,n.flowPace*=r.flowPace;for(let e of Qe)n[e]+=r[e];for(let e of W)n[e]*=r[e];for(let e of $e)n[e]*=r[e];return n}var it=1/120,G=-1.25,at=-1.05,ot=.02,st=8,ct=.1,K=(e,t=0)=>{let n=.35*Math.sin(e*1.7),r=Math.sqrt(1-n*n),i={x:Math.cos(e)*r,y:Math.sin(e)*r,z:n},a=Math.abs(t),o=i.x*(1-a)+.18*Math.sin(e)*a,s=i.y*(1-a)+Math.sign(t)*a,c=i.z*(1-a)+.1*a,l=Math.hypot(o,s,c)||1;return{x:o/l,y:s/l,z:c/l}};function lt(){return{amount:0,speed:0,spin:0,spinSpeed:0,spun:!1,turned:0,wobble:0,wobbleSpeed:0,waves:[{...K(.4),front:G},{...K(.4),front:99}],heading:.4,lead:G}}function ut(e,t,n,r,i,a){let o=2*Math.PI*r,s=t+(o*o*(n-e)-2*i*o*t)*a;return[e+s*a,s]}var dt=(e,t,n)=>{let r=Math.min(Math.max((n-e)/(t-e),0),1);return r*r*(3-2*r)},ft=(e,t)=>e*(.11+1.2*t);function q(e,t,n,r){let i=ft(n,r)+ot;return e.front<=-1-i||e.front>=1+1.1*t+i}function pt(e,t,n,r){return q(e.waves[1],t,n,r)?1:q(e.waves[0],t,n,r)?0:-1}function mt(e,t,n,r,i,a,o=1,s=h.spikeGap){for(let n of e.waves)n.front+=a*t*(n.fast??1);e.lead+=a*t;let c=Math.max(h.waveGap,.55*n+.02)+(1-i)*1.8,l=()=>(e.heading+=2.4,e.lead=G,e.amount>=1&&(e.wobbleSpeed-=h.waveKnock),{...K(e.heading,r),front:G});if(e.waves[0].fast===void 0&&e.waves[1].fast===void 0)e.waves[0].front>=c&&(e.waves=[l(),e.waves[0]]);else if(e.lead>=c){let t=pt(e,n,o,s);t>=0&&(e.waves=[l(),e.waves[1-t]])}}function ht(e,t,n,r,i,a){let o=pt(e,n,r,i);if(o>=0)return t.wait>0?!1:(e.waves=[{...t.across===0?K(e.heading,t.up):K(t.across>0?0:Math.PI),front:Math.min(at,-1-ft(r,i)-ot),fast:t.fast},e.waves[1-o]],!0);if(!t.begun)return!1;let s=e.waves[0].front>=e.waves[1].front?e.waves[0]:e.waves[1],c=1+1.1*n+ft(r,i)+ot-s.front;return c>st*(t.wait+ct)||(s.front+=Math.min(t.wait>0?c*Math.min(1,a/t.wait):c,st*a),s.fast=s.fast??1),!1}function gt(e,t,n,r,i,a,o,s,c,l,u,d=.5,f=1,p=h.spikeGap){let m=+!!t;if(n!==null)e.amount=n,e.spin=n,e.wobble=0;else if(r)e.amount=m,e.spin=0,e.wobble=0,e.spun=t;else{!t&&e.spun&&(e.spun=!1,e.spin=Math.min(1,Math.max(0,d)),e.spinSpeed=0);let n=Math.max(1,Math.ceil(u/it));for(let r=0;r<n;r++){let r=Math.max(-h.pace,Math.min(h.pace,(m-e.amount)*h.landing));e.speed+=(r-e.speed)*Math.min(1,u/n*h.ease),e.amount+=e.speed*(u/n);let i=Math.max(-h.spinPace,Math.min(h.spinPace,((e.spun?0:m)-e.spin)*h.spinLanding));e.spinSpeed+=(i-e.spinSpeed)*Math.min(1,u/n*h.ease),e.spin+=e.spinSpeed*(u/n),!t&&e.spin<0&&(e.spin=0,e.spinSpeed=0),[e.wobble,e.wobbleSpeed]=ut(e.wobble,e.wobbleSpeed,h.wobblePush*e.speed-h.stirPush*Math.min(a,4),h.wobbleHz,h.wobbleDamping,u/n)}Math.abs(e.amount-m)<.0015&&Math.abs(e.speed)<.01&&(e.amount=m,e.speed=0),t&&!e.spun&&e.spin>.9985&&(e.spun=!0,e.spin=0,e.spinSpeed=0)}e.amount=Math.min(Math.max(e.amount,0),1),e.turned=e.spin*dt(.45,.9,e.amount),r?(e.waves=[{...K(.4),front:.15},{...K(.4),front:99}],e.lead=.15):mt(e,o*(1+.6*i),s,c,l,u,f,p)}function _t(e,t,n,r,i){let a=i*t.flowPace*n*(1+qe(r));e.x+=a*t.flowX,e.y+=a*t.flowY,e.swirl+=a*(.4+t.swirl)}function vt(e,t,n){return n.x=e.x+t.flowX,n.y=e.y+t.flowY,n.swirl=e.swirl+t.swirl,n}function yt(e,t){return e.front+t.slideX*e.x+t.slideY*e.y}var bt={pace:4,slowest:.2,late:.12};function xt(e,t,n){return{length:e.furLength*t/.6,rag:e.furRag,gap:h.spikeGap*n*e.furFine}}function St(e,t,n,r,i){let a=B(e);if(!a)return;let o=bt.pace*Math.sqrt(a.speed)/Math.max(n.furPace,bt.slowest);(ht(t,{...a,fast:o},r.length,r.rag,r.gap,i)||a.wait<-bt.late)&&Ie(e)}function Ct(e,t,n){let r=Math.max(0,Math.min(1,(n-e)/(t-e)));return r*r*(3-2*r)}function wt(e,t,{amount:n,radius:r,feel:i,spikiness:a}){let o=Math.max(t.wide,t.half),c=Ct(.48,.9,n),l=o/.73,u=l+(r/.66-l)*c,d=i.sproutTall*Math.sqrt(t.wide*t.half)/de,f=t.half*i.headTall+2*d+(.2+.12*i.sproutUp)*o,p=Ct(.2,.8,i.sprout)*Math.min(1,a/s)*(1-Ct(0,.3,n)),m=Math.max(0,f-l)*p;return{unit:Math.min(e.width,e.height)/(2*(u+.6*m)),lift:-.4*m}}var Tt=u.length,Et=p.length,Dt=`
uniform vec3 uRamp[${Tt}];
uniform float uSlide;    // how far the head's bands are pushed by the flow, as a share of the ramp
uniform vec3 uFlowed;    // how far the colours have travelled across, up, and round
uniform vec3 uFlow;      // which way they travel, as a direction, and how hard they swirl
uniform vec4 uPatch[${Et}];      // x, y, radius, unused
uniform vec3 uPatchColor[${Et}];

// A point along the head's ramp, 0 at the crown and 1 at the chin.
vec3 rampAt(float along) {
  float t = clamp(along, 0.0, 1.0) * float(${Tt-1});
  vec3 color = uRamp[0];
  for (int i = 1; i < ${Tt}; i++) {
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
  return mix(color, uRamp[${Tt-1}], jaw);
}

// p is in figure units, with the head's centre at the origin.
vec3 bodyColour(vec2 p) {
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int i = 0; i < ${Et}; i++) {
    vec2 d = p - uPatch[i].xy;
    float w = exp(-dot(d, d) / (uPatch[i].z * uPatch[i].z));
    sum += uPatchColor[i] * w;
    total += w;
  }
  return sum / max(total, 1e-5);
}
`,Ot=e=>e.toFixed(5),kt=72,J=`
uniform float uBall;     // 0 the figure, 1 the ball
uniform float uSpin;     // how far the forming ball has turned, in radians
uniform float uBallR;    // the ball's radius, in units
uniform float uWobble;   // the ball's jiggle. Above 0 it stands taller, below 0 it sits wider
uniform vec4 uWaveA;     // the way a wave runs across the ball, and where its front is along that way
uniform vec4 uWaveB;     // the wave before it, still leaving
uniform float uRag;      // how ragged a wave's front is. 1 is the plain ball's
uniform vec3 uSpike;     // angle between spikes in radians, the tallest spike in units, the wave's length in radii

const vec2 BALL_AT = vec2(${Ot(h.centre.x)}, ${Ot(h.centre.y)});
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
  pace = max(pace, (to - from) / ${kt}.0);

  vec4 near;
  float tall;
  float above;
  float t = from;
  float before = from;
  float nearest = 1.0;
  float nearestAt = from;
  bool hit = false;
  float risen = 0.0;
  for (int i = 0; i <= ${kt}; i++) {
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
`;function At(e,t,n,r,i){let a=i*i,o=a*i;return((1-3*i+3*a-o)*e+(4-6*a+3*o)*t+(1+3*i+3*a-3*o)*n+o*r)/6}function jt(e){let t=e.length,n=[2*e[0][0]-e[1][0],e[1][1]],r=[2*e[t-1][0]-e[t-2][0],2*e[t-1][1]-e[t-2][1]],i=[n,...e,r],a=(e,t)=>At(i[e][0],i[e+1][0],i[e+2][0],i[e+3][0],t),o=(e,t)=>At(i[e][1],i[e+1][1],i[e+2][1],i[e+3][1],t),s=[];for(let e=0;e<t-1;e++)s.push(a(e,0));let c=s[0],l=a(t-2,1);return e=>{if(e<=c)return o(0,0);if(e>=l)return o(t-2,1);let n=0;for(;n<t-2&&e>s[n+1];)n++;let r=0,i=1;for(let t=0;t<32;t++){let t=(r+i)/2;a(n,t)<e?r=t:i=t}return o(n,(r+i)/2)}}function Mt(e){let t=[];for(let n=0;n<512;n++){let r=-1+2*n/511,i=r<e.mid,a=Math.min(1,i?(e.mid-r)/(e.mid+1):(r-e.mid)/(1-e.mid)),o=i?e.low:e.high;t.push(e.wide*Math.max(0,1-a**+o)**(1/o))}return t}var Nt=1.1;function Y(e){return{name:e.name,half:e.half,widths:Mt(e),full:Mt({...e,low:e.low+Nt}),wide:e.wide,depth:e.depth,drift:0,pivot:e.pivot*e.half,eyes:{x:e.eyes.fx*e.wide,y:e.eyes.fy*e.half,halfWide:e.eyes.w/2,halfTall:e.eyes.h/2,tilt:e.eyes.tilt,pill:e.eyes.pill,swing:e.eyes.swing}}}var Pt={fy:.05,w:.03,h:.052,tilt:0,pill:1,swing:0},Ft={fx:.58,fy:-.15,w:.022,h:.022,tilt:0,pill:1,swing:0},It={fx:.49,fy:.15,w:.052,h:.036,tilt:0,pill:1,swing:.5},Lt={fx:.42,fy:-.05,w:.058,h:.062,tilt:0,pill:1,swing:0},Rt={fx:.5,fy:.15,w:.052,h:.1,tilt:0,pill:1,swing:0},zt={fx:.45,fy:-.15,w:.08,h:.08,tilt:0,pill:1,swing:0},Bt={fx:.6,fy:0,w:.052,h:.06,tilt:0,pill:1,swing:0},Vt=1.1,Ht={small:Y({name:`Small`,half:.105,wide:.115,mid:-.1,low:2.1,high:2,depth:Vt,pivot:-.24,eyes:Ft}),capsule:Y({name:`Capsule`,half:.19,wide:.105,mid:0,low:3.2,high:3.2,depth:Vt,pivot:-.42,eyes:Rt}),big:Y({name:`Big`,half:.17,wide:.16,mid:-.15,low:2.3,high:2.1,depth:Vt,pivot:-.41,eyes:Lt}),block:Y({name:`Block`,half:.12,wide:.125,mid:.6,low:2.6,high:2.95,depth:Vt,pivot:-.3,eyes:It}),pebble:Y({name:`Pebble`,half:.115,wide:.16,mid:-.1,low:1.9,high:1.8,depth:Vt,pivot:-.26,eyes:{...Pt,fx:.41}}),drop:Y({name:`Drop`,half:.17,wide:.12,mid:-.35,low:2.2,high:1.55,depth:Vt,pivot:-.42,eyes:{...Pt,fx:.4}}),dome:Y({name:`Dome`,half:.13,wide:.135,mid:-.7,low:5,high:2,depth:Vt,pivot:-.35,eyes:zt}),loaf:Y({name:`Loaf`,half:.095,wide:.19,mid:0,low:3.2,high:3.2,depth:Vt,pivot:-.16,eyes:Bt})},Ut=Object.keys(Ht),Wt=.7;function Gt(e,t,n={}){let r=jt(t),i=[];for(let e=0;e<512;e++)i.push(r(Wt*(1-e/511)));let a=i[511],o=Math.max(...i),s=n.neck??t[0][1];for(let e=0;e<512;e++){let t=i[e]+(s-a)*(1-Math.min(1,Math.max(0,(i[e]-a)/(o-a))));i[e]=s+(t-s)*(n.shoulders??1)}return{name:e,widths:i,top:0,base:-.7,neck:s,widest:Math.max(...i)}}var Kt={mountain:Gt(`Mountain`,[[0,.058],[.025,.066],[.07,.24],[.14,.335],[.3,.385],[.7,.4]],{shoulders:.9}),column:Gt(`Column`,[[0,.06],[.03,.13],[.08,.165],[.2,.175],[.7,.18]],{neck:.045}),square:Gt(`Square`,[[0,.05],[.03,.05],[.05,.085],[.085,.29],[.125,.338],[.3,.35],[.7,.35]],{neck:.047}),longneck:Gt(`Long neck`,[[0,.03],[.1,.032],[.16,.06],[.26,.16],[.45,.22],[.7,.25]]),slight:Gt(`Slight`,[[0,.04],[.04,.1],[.12,.15],[.6,.19]]),shrug:Gt(`Shrug`,[[0,.055],[.02,.062],[.05,.2],[.09,.238],[.16,.25],[.7,.26]]),taper:Gt(`Taper`,[[0,.035],[.05,.045],[.1,.11],[.2,.14],[.45,.17],[.7,.2]])},qt=Object.keys(Kt),Jt=.03,Yt=.15,Xt=63,Zt=.8,Qt=.004,X={deep:[.96,1.04],deepFrom:-.64,deepTo:.43,driftFrom:-.75,driftTo:.64},$t=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)},Z=(e,t,n)=>e+(t-e)*n;function en(e){let t=1/0;for(let n=0;n<512;n++){let r=-e.half+2*e.half*n/511,i=r/e.half,a=e.depth*Z(X.deep[0],X.deep[1],$t(X.deepFrom,X.deepTo,i)),o=e.drift*e.wide*Z(1,-1,$t(X.driftFrom,X.driftTo,i));for(let i=0;i<32;i++){let s=2*Math.PI*i/32;t=Math.min(t,Math.hypot(e.widths[n]*Math.cos(s),r-e.pivot,o+e.widths[n]*a*Math.sin(s)))}}return t*Zt-Qt}function tn(e,t){return Kt[t].neck<=en(Ht[e])}Ut.flatMap(e=>qt.filter(t=>tn(e,t)).map(t=>({head:e,body:t})));var nn={keeper:{head:`small`,body:`mountain`,sink:.045},visitor:{head:`capsule`,body:`slight`,sink:.03},sprout:{head:`big`,body:`slight`,sink:.035},sentinel:{head:`block`,body:`square`,sink:.01},lantern:{head:`pebble`,body:`column`,sink:.03},flame:{head:`drop`,body:`taper`,sink:.03},warden:{head:`dome`,body:`square`,sink:.03}},rn=Object.keys(nn);function an(e){return rn.find(t=>nn[t].head===e.head&&nn[t].body===e.body)??null}var on=.775,sn=.19,cn=.88,ln=(e,t)=>{let n=Math.min(1,Math.max(0,t))*(e.length-1),r=Math.min(e.length-2,Math.floor(n));return Z(e[r],e[r+1],n-r)};function un(e,t,n){let r=on*n,i=t-sn*t,a=new Float32Array(181);for(let n=0;n<=180;n++){let o=Math.PI*n/180,s=Math.sin(o)*r,c=Math.cos(o)*i,l=0,u=4;for(let n=0;n<24;n++){let n=.5*(l+u);Math.abs(c*n)<=t&&s*n<=ln(e,(c*n+t)/(2*t))?l=n:u=n}a[n]=Math.min(1,cn*l)}return a}function dn(e,t){return ln(e.pulls,Math.abs(t-2*Math.PI*Math.round(t/(2*Math.PI)))/Math.PI)}function fn(e){let t=Ht[e.head],n=Kt[e.body],r=an(e),i=Math.min(-t.half+(r?nn[r].sink:Jt),t.pivot),a=Float32Array.from(t.widths),o={wide:t.wide,half:t.half,pivot:t.pivot,depth:t.depth,drift:t.drift,eyes:{...t.eyes},top:i,base:i+n.base-n.top,neck:n.neck,widest:n.widest,head:a,full:Float32Array.from(t.full),body:Float32Array.from(n.widths),turn:38,pulls:un(a,t.half,t.wide)},s=Math.asin(Math.min(1,t.eyes.x/mn(o,t.eyes.y)))*180/Math.PI;return o.turn=Math.min(38,Xt-s),o}function pn(e,t,n){let r=(e,t)=>e.map((e,r)=>Z(e,t[r],n)),i={};for(let r of Object.keys(e.eyes))i[r]=Z(e.eyes[r],t.eyes[r],n);return{wide:Z(e.wide,t.wide,n),half:Z(e.half,t.half,n),pivot:Z(e.pivot,t.pivot,n),depth:Z(e.depth,t.depth,n),drift:Z(e.drift,t.drift,n),eyes:i,top:Z(e.top,t.top,n),base:Z(e.base,t.base,n),neck:Z(e.neck,t.neck,n),widest:Z(e.widest,t.widest,n),head:r(e.head,t.head),full:r(e.full,t.full),body:r(e.body,t.body),turn:Z(e.turn,t.turn,n),pulls:r(e.pulls,t.pulls)}}function mn(e,t){let n=Math.min(1,Math.max(0,(t+e.half)/(2*e.half)))*511,r=Math.min(510,Math.floor(n));return Z(e.head[r],e.head[r+1],n-r)}function hn(e,t){for(let n=511;n>0;n--){if(e.head[n-1]>=t){let r=e.head[n-1]-e.head[n],i=r>1e-6?(e.head[n-1]-t)/r:0;return-e.half+2*e.half*(n-1+Math.min(1,Math.max(0,i)))/511}if(e.head[n-1]<e.head[n])return-e.half+2*e.half*n/511}return-e.half}function gn(e,t){let{x:n,y:r,halfWide:i,halfTall:a}=e.eyes,o=1/0;for(let t of[r-a,r,r+a])o=Math.min(o,mn(e,t));let s=(o-.008-n-t)/i,c=(n-.004)/i;return Math.max(.3,Math.min(s,c))}function _n(e,t=new Uint8Array(6144)){let n=1e-6,r=1e-6;for(let t=0;t<512;t++)n=Math.max(n,e.head[t]*e.head[t],e.full[t]*e.full[t]),r=Math.max(r,e.body[t]);return[{values:e.head,range:n,power:2},{values:e.full,range:n,power:2},{values:e.body,range:r,power:1}].forEach(({values:e,range:n,power:r},i)=>{for(let a=0;a<512;a++){let o=Math.round(Math.min(Math.max(e[a]**r/n,0),1)*65535),s=(i*512+a)*4;t[s]=o>>8,t[s+1]=o&255,t[s+3]=255}}),{width:512,height:3,bytes:t,headRange:n,bodyRange:r}}var vn={place:{hz:1.25,damping:.42},aim:{hz:3.4,damping:.35},length:{hz:3.8,damping:.32}},yn=9,bn=.13,xn=3,Sn=.01,Cn=.2,wn=.8;function Tn(){return{blobs:Array.from({length:13},()=>({place:0,placeSpeed:0,aim:0,aimSpeed:0,length:0,lengthSpeed:0,root:0,tip:0}))}}var En=e=>e-Math.floor(e),Dn=(e,t)=>En(Math.sin(e*127.1+t*311.7)*43758.5453),On=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)},kn=(e,t,n)=>e+(t-e)*n,An=e=>e-2*Math.PI*Math.round(e/(2*Math.PI));function jn(e,t,n){let r=e.pivot+(e.half-e.pivot)*n,i=e.pivot-(e.half+e.pivot)*n,a=sn*e.half;return{top:r,x:on*e.wide*t,y:.5*(r-i)-a,middle:.5*(r+i),inset:a}}var Mn=e=>Math.sqrt(e.wide*e.half)/de;function Nn(e,t,n){let r=dn(e,n);return{x:Math.sin(n)*t.x*r,y:t.middle+Math.cos(n)*t.y*r}}function Pn(e,t,n){let r=Math.sign(n),i=Math.asin(Math.max(-.99,Math.min(.99,n/t.x)));if(dn(e,i)>=1)return i;let a=0,o=Math.PI/2;for(let r=0;r<20;r++){let r=.5*(a+o);Nn(e,t,r).x<Math.abs(n)?a=r:o=r}return r*.5*(a+o)}function Fn(e,t,n,r,i,a){let o=Math.max(1,Math.round(e.sproutCount)),s=jn(n,r,i),c=Mn(n),l=n.wide*r,u=2*Math.min(e.sproutSpread*l,.97*Nn(n,s,Math.PI/2).x*o/Math.max(o-1,1))/o,d=t*e.sproutBeat,f=[];for(let t=0;t<o;t++){let l=t-.5*(o-1),p=l*u,m=Pn(n,s,p),h=Nn(n,s,m).y,g=n.pivot+(hn(n,Math.abs(p)/r)-n.pivot)*i,_=.5+.5*Math.sin(d*.6-Math.abs(l)*.9),ee=.5*_*_*_+.3*Math.sin(d*1.3+l*2.4)+.2*Math.sin(d*2.9+l*5.1),te=e.sproutTall*c*(1+ee),ne=g+Math.min(Math.max(s.top+te-g,0),xn*te)*a,re=Math.max(ne-h,0),ie=Math.min(e.sproutFat*c,.48*u)*Math.min(re/Math.max(ne-g,.004),4);f.push({place:m,aim:-m+.1*Math.sin(d*.5+l*1.7),length:re,root:ie,tip:0})}return f}function In(e,t,n,r){let i=Math.max(1,Math.min(13,Math.round(e.sproutCount))),a=t*e.sproutBeat,o=Mn(n),s=r**.75,c=[];for(let t=0;t<i;t++){let l=t-.5*(i-1),u=a*.33+l*.37+.6*Math.sin(a*.11+l),d=kn(Dn(Math.floor(u),l+9),Dn(Math.floor(u)+1,l+9),On(0,.18,En(u))),f=kn(Math.sin(a+l*2.1),2*d-1,e.sproutJolt),p=kn(.12*Math.sin(a*.5+l*1.9),.5*(Dn(Math.floor(u+.4),l+31)-.5),e.sproutJolt),m=e.sproutAt+l*e.sproutSpread,h=e.sproutAt+l*e.sproutSpread*1.25+p,g=Math.atan2(Math.sin(h)+.9*e.sproutDroop,Math.cos(h)-.7*e.sproutDroop),_=e.sproutTall*o*r*(.85+.25*Math.sin(l*4.1+1))*(1+kn(.1,.55,e.sproutJolt)*f)+sn*n.half;c.push({place:An(m),aim:An(g-m),length:_,root:e.sproutFat*o*s,tip:e.sproutBud*o*s})}return c}function Ln(e,t,n,r,i,a){let o=(e.sproutUp>=.5?Fn(e,t,n,r,i,a):In(e,t,n,a)).sort((e,t)=>e.place-t.place),s=[],c=o.filter(e=>Math.abs(e.place)>Math.PI-.05);for(let e of c)s.push({...e,place:-Math.PI});for(let e of o)c.includes(e)||s.push(e);for(let e of c)s.push({...e,place:Math.PI});return Array.from({length:13},(e,t)=>s[Math.min(s.length-1,Math.floor((t+.5)/13*s.length))])}function Rn(e,t,n,r,i,a){let o=2*Math.PI*r,s=t+(o*o*(n-e)-2*i*o*t)*a;return[e+s*a,s]}function zn(e,t,n,r,i,a,o,s,c){let l=On(Cn,wn,t.sprout)*Math.min(1,Math.max(0,o)),u=l>Sn,d=u?Ln(t,n,r,i,a,l):null,f=s?1:Math.max(1,Math.ceil(c*120)),p=c/f;e.blobs.forEach((e,t)=>{let n=d?d[t]:{place:e.place,aim:e.aim,length:0,root:e.root,tip:e.tip};if((s||e.length<.004&&e.lengthSpeed<=0&&u)&&(e.place=n.place,e.aim=n.aim,e.root=n.root,e.tip=n.tip,e.placeSpeed=e.aimSpeed=0,s)){e.length=n.length,e.lengthSpeed=0;return}let r=1+.22*Math.sin(t*2.4+1);for(let t=0;t<f;t++)[e.place,e.placeSpeed]=Rn(e.place,e.placeSpeed,n.place,vn.place.hz*r,vn.place.damping,p),[e.aim,e.aimSpeed]=Rn(e.aim,e.aimSpeed,n.aim,vn.aim.hz*r,vn.aim.damping,p),[e.length,e.lengthSpeed]=Rn(e.length,e.lengthSpeed,n.length,vn.length.hz*r,vn.length.damping,p),e.length<0&&(e.length=0,e.lengthSpeed=0);let i=Math.exp(-c*yn);e.root=n.root+(e.root-n.root)*i,e.tip=n.tip+(e.tip-n.tip)*i})}function Bn(e,t,n,r,i,a,o,s){let c=jn(t,r,i),l=Math.cos(n[0]),u=-Math.sin(n[0]),d=Math.cos(n[1]),f=-Math.sin(n[1]),p=Math.cos(n[2]),m=Math.sin(n[2]),h=p*l,g=-p*u*f-m*d,_=m*l,ee=-m*u*f+p*d,te=(e,n,r)=>{o[r]=e*h+(n-t.pivot)*_,o[r+1]=e*g+(n-t.pivot)*ee+t.pivot},ne=0,re=0;return e.blobs.forEach((e,n)=>{let r=e.length*a,{x:i,y:o}=Nn(t,c,e.place),l=e.place+e.aim-Math.max(-1.1,Math.min(1.1,bn*e.placeSpeed));te(i,o,n*4),te(i+Math.sin(l)*r,o+Math.cos(l)*r,n*4+2);let u=Math.min(1,Math.abs(e.placeSpeed)/4),d=Math.min(1,r/c.inset);s[n*2]=e.root*d,s[n*2+1]=(e.tip+.012*u*Math.min(1,Math.max(0,r-c.inset)/.03))*d,ne=Math.max(ne,u),re=Math.max(re,r)}),re>.002?ne:-1}var Vn=e=>e.toFixed(5),Hn=`
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`,Un=`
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

${Dt}
${J}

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
    uHead.w * mix(${Vn(X.deep[0])}, ${Vn(X.deep[1])}, smoothstep(${Vn(X.deepFrom)}, ${Vn(X.deepTo)}, share)),
    uDrift * mix(1.0, -1.0, smoothstep(${Vn(X.driftFrom)}, ${Vn(X.driftTo)}, share)));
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
`;function Wn(e,t,n){let r=e.createShader(t);if(!r)throw Error(`Could not create shader`);if(e.shaderSource(r,n),e.compileShader(r),!e.getShaderParameter(r,e.COMPILE_STATUS))throw Error(e.getShaderInfoLog(r)??`Shader compile failed`);return r}function Gn(e){let t=e.createProgram();if(!t)throw Error(`Could not create program`);if(e.attachShader(t,Wn(e,e.VERTEX_SHADER,Hn)),e.attachShader(t,Wn(e,e.FRAGMENT_SHADER,Un)),e.linkProgram(t),!e.getProgramParameter(t,e.LINK_STATUS))throw Error(e.getProgramInfoLog(t)??`Program link failed`);e.useProgram(t);let n=e.createBuffer();e.bindBuffer(e.ARRAY_BUFFER,n),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),e.STATIC_DRAW);let r=e.getAttribLocation(t,`aPos`);e.enableVertexAttribArray(r),e.vertexAttribPointer(r,2,e.FLOAT,!1,0,0);let i=new Map,a=n=>(i.has(n)||i.set(n,e.getUniformLocation(t,n)),i.get(n)??null),o=new Map;return{set(t,n,r,i,o){let s=a(t);r===void 0?e.uniform1f(s,n):i===void 0?e.uniform2f(s,n,r):o===void 0?e.uniform3f(s,n,r,i):e.uniform4f(s,n,r,i,o)},table(t,n,r,i,s){e.activeTexture(e.TEXTURE0+n),o.has(n)||(o.set(n,e.createTexture()),e.bindTexture(e.TEXTURE_2D,o.get(n)??null),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.uniform1i(a(t),n)),e.bindTexture(e.TEXTURE_2D,o.get(n)??null),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,r,i,0,e.RGBA,e.UNSIGNED_BYTE,s)},setList(t,n,r){let i=a(t);n===2?e.uniform2fv(i,r):n===3?e.uniform3fv(i,r):e.uniform4fv(i,r)}}}var Kn={calm:{pleasure:.7,arousal:-1,dominance:.4},warm:{pleasure:.5,arousal:0,dominance:.25},curious:{pleasure:1,arousal:1,dominance:-1},unsure:{pleasure:-.25,arousal:.25,dominance:-.5},delighted:{pleasure:1,arousal:1,dominance:1},startled:{pleasure:-1,arousal:1,dominance:-1},angry:{pleasure:-1,arousal:1,dominance:1},deflated:{pleasure:-1,arousal:-1,dominance:-1},docile:{pleasure:1,arousal:-1,dominance:-1},disdainful:{pleasure:-1,arousal:-1,dominance:1},neutral:{pleasure:0,arousal:0,dominance:0}},qn=4,Jn=1e-4,Yn=(e,t)=>Math.hypot(e.pleasure-t.pleasure,e.arousal-t.arousal,e.dominance-t.dominance),Xn=e=>Math.min(1,Math.max(-1,e)),Zn=e=>({pleasure:Xn(e.pleasure),arousal:Xn(e.arousal),dominance:Xn(e.dominance)});function Qn(e){let t={},n=y.find(t=>Yn(e,Kn[t])<Jn),r=0;for(let i of y)t[i]=n?+(i===n):1/Yn(e,Kn[i])**+qn,r+=t[i];for(let e of y)t[e]/=r;return t}var $n=[`sproutAt`,`sproutSpread`,`sproutTall`,`sproutFat`,`sproutBud`,`sproutBeat`,`sproutDroop`,`sproutCount`,`sproutUp`,`sproutJolt`];function er(e,t){if(!t)return e;let n={...e};for(let r of y)t[r]&&(n[r]={...e[r],...t[r]});return n}function tr(e,t,n=he){let r=Qn(e),i=n[y[0]];for(let e of Object.keys(i)){let a=i[e];if(typeof a==`number`){let i=0;for(let t of y)i+=r[t]*n[t][e];t[e]=i}else{let i=t[e];for(let t=0;t<a.length;t++){let a=0;for(let i of y)a+=r[i]*n[i][e][t];i[t]=a}}}let a=0,o=null;for(let e of y){let t=r[e]*n[e].sprout;t>a&&(a=t,o=n[e])}if(o)for(let e of $n)t[e]=o[e];return t}function nr(e){if(typeof e!=`string`)return Zn(e);let t=Kn[e];if(!t)throw Error(`visi: no feeling named "${e}"`);return{...t}}var Q=(e,t,n)=>Math.min(n,Math.max(t,e)),rr=1/120;function ir({width:e,height:t}){return Math.min(t*l.height,e*l.width)}function ar(e,t){return{x:e.width/2,y:e.height/2-t*ir(e)}}function or(e,t,n){if(!e)return null;let r=ar(t,n),i=Math.max(1,t.width,t.height)/2;return{x:Q((e.x-r.x)/i,-1,1),y:Q((r.y-e.y)/i,-1,1)}}function sr(e,t,n){let r=ar(t,n),i=e.x-r.x,a=r.y-e.y,o=Math.max(t.width/2,t.height/2,Math.abs(i),Math.abs(a),1);return{x:i/o,y:a/o}}function cr(e,t,n,r){return t+(e-t)*Math.exp(-n*r)}function lr(e,t,n,{hz:r,damping:i},a,o){let s=2*Math.PI*r*a,c=t+(s*s*(n-e)-2*i*s*t)*o;return[e+c*o,c]}function ur(e,t,n,r,i,a){[e.x,t.x]=lr(e.x,t.x,n.x,r,i,a),[e.y,t.y]=lr(e.y,t.y,n.y,r,i,a)}function dr(){return{seen:null,drift:{x:0,y:0},interest:0,focus:{x:0,y:0},head:{x:0,y:0},headSpeed:{x:0,y:0},gaze:{x:0,y:0},gazeSpeed:{x:0,y:0},body:{x:0,y:0},bodySpeed:{x:0,y:0},tilt:0,openLeft:1,openRight:1}}function fr(e,t,n,r,i,a,o){let s=t&&e.seen?{x:(t.x-e.seen.x)/a,y:(t.y-e.seen.y)/a}:{x:0,y:0};e.drift.x=cr(e.drift.x,s.x,a,18),e.drift.y=cr(e.drift.y,s.y,a,18),e.seen=t?{...t}:null;let c=Math.min(Math.hypot(e.drift.x,e.drift.y),3),l=t||o?n.rest:0;e.interest+=(n.notice*c*(1-e.interest)-n.bore*(e.interest-l))*a,e.interest=Q(e.interest,0,1);let u=Q(e.interest/.3,0,1),d=o??(t?{x:(t.x+e.drift.x*n.lead)*u,y:(t.y+e.drift.y*n.lead)*u}:{x:0,y:0}),f=n.focusRate*i*(o?2:.2+e.interest);e.focus.x=cr(e.focus.x,Q(d.x,-1.2,1.2),a,f),e.focus.y=cr(e.focus.y,Q(d.y,-1.2,1.2),a,f),ur(e.head,e.headSpeed,{x:e.focus.x*n.head.gain,y:e.focus.y*n.head.gain},n.head,i,a),ur(e.body,e.bodySpeed,{x:e.focus.x*n.body.gain,y:e.focus.y*n.body.gain},n.body,i,a);let p={x:Q((e.focus.x-e.head.x)*2.2,-1,1),y:Q((e.focus.y-e.head.y)*2.2,-1,1)};ur(e.gaze,e.gazeSpeed,p,n.eyes,i,a),e.tilt=cr(e.tilt,n.tilt*e.interest*Q(e.focus.x*3,-1,1),a,3*i),e.openLeft=cr(e.openLeft,r[0],a,r[0]<e.openLeft?_.shut:_.open),e.openRight=cr(e.openRight,r[1],a,r[1]<e.openRight?_.shut:_.open)}function pr(e,t,n,r,i,a,o=null){if(a<=0)return;let s=Math.max(1,Math.ceil(a/rr));for(let c=0;c<s;c++)fr(e,o?null:t,n,r,i,a/s,o)}function mr(e,t,n=Math.random){return{next:e+t[0]+n()*(t[1]-t[0]),until:0}}function hr(e,t,n){e.until=t+g,e.next=Math.max(e.next,t+n[0])}function gr(e,t,n,r=Math.random){return e.next-t>n[1]&&(e.next=mr(t,n,r).next),t>=e.next&&(e.until=t+g,e.next=mr(t,n,r).next),t<e.until}var _r=.35,vr=.5,yr=[`turn`,`tint`,`feelings`],br=/^#([0-9a-f]{3}|[0-9a-f]{6})$/i,xr=e=>typeof e==`string`?`"${e}"`:String(e);function Sr(e,t){if(typeof e!=`string`||!br.test(e))throw Error(`visi: ${t} is ${xr(e)}. It must be a hex colour such as "#3b6cff"`);let n=e.length===4?[...e.slice(1)].map(e=>e+e).join(``):e.slice(1),r=e=>parseInt(n.slice(e,e+2),16)/255;return[r(0),r(2),r(4)]}var Cr=(e,t,n)=>[e[0]+(t[0]-e[0])*n,e[1]+(t[1]-e[1])*n,e[2]+(t[2]-e[2])*n];function wr(e,t){let n=Math.min(1,Math.max(0,t))*(e.length-1),r=Math.floor(n);return Cr(e[r],e[Math.min(e.length-1,r+1)],n-r)}function Tr(e){if(e===void 0)return he;if(typeof e!=`object`||!e||Array.isArray(e))throw Error(`visi: colours must be an object with any of turn, tint and feelings`);for(let t of Object.keys(e))if(!yr.includes(t))throw Error(`visi: colours has no part named "${t}". Its parts are turn, tint and feelings`);let{turn:t,tint:n,feelings:r}=e;if(t!==void 0&&!(typeof t==`number`&&Number.isFinite(t)))throw Error(`visi: colours.turn is ${xr(t)}. It must be a number of degrees`);let i=n===void 0?null:Sr(n,`colours.tint`);if(r!==void 0&&(typeof r!=`object`||!r||Array.isArray(r)))throw Error(`visi: colours.feelings must be an object of feelings, each with a list of hex colours`);let a={};for(let[e,t]of Object.entries(r??{})){if(!y.includes(e))throw Error(`visi: colours.feelings has no feeling named "${e}". The feelings are ${y.join(`, `)}`);if(!Array.isArray(t))throw Error(`visi: colours.feelings.${e} is ${xr(t)}. It must be a list of two or more hex colours`);if(t.length<2)throw Error(`visi: colours.feelings.${e} has ${t.length===1?`1 colour`:`no colours`}. It needs two or more`);a[e]=t.map((t,n)=>Sr(t,`colours.feelings.${e}[${n}]`))}let o=e=>{let n=[];for(let r=0;r<e.length;r+=3){let a=[e[r],e[r+1],e[r+2]];t!==void 0&&(a=fe(a,t)),i&&(a=Cr(a,i,_r)),n.push(...a)}return n},s={};for(let e of y){let n=a[e],r=he[e];if(!n&&t===void 0&&!i){s[e]=r;continue}let c=n?u.flatMap((e,t)=>wr(n,vr*t/(u.length-1))):r.ramp,l=n?b(wr(n,vr),wr(n,1.5/2),wr(n,1)):r.body;s[e]={...r,ramp:o(c),body:o(l)}}return s}var Er=3,Dr=2,Or=[`size`,`speed`,`side`,`lead`],kr=new WeakMap,Ar=e=>kr.get(e),jr=e=>Math.min(1,Math.max(0,e));function Mr(e,t){if(e.figure!==void 0&&!(e.figure in nn))throw Error(`visi: no figure named "${e.figure}"`);let n=e.figure===void 0?void 0:nn[e.figure],r=e.head??n?.head??t?.head,i=e.body??n?.body??t?.body;if(r===void 0||i===void 0)throw Error(`visi: createVisi needs a figure, or a head and a body`);if(!(r in Ht))throw Error(`visi: no head named "${r}"`);if(!(i in Kt))throw Error(`visi: no body named "${i}"`);if(!tn(r,i))throw Error(`visi: ${Nr(r,i)}`);return{head:r,body:i}}var Nr=(e,t)=>`the ${e} head cannot sit on the ${t} body: its neck is too wide to end inside that head`,Pr=(e,t)=>typeof t==`string`&&Object.prototype.hasOwnProperty.call(e,t),$=e=>typeof e==`string`?`"${e}"`:String(e),Fr=[`feeling`,`hold`,`activity`,`spikiness`,`figure`,`head`,`body`,`restingMood`,`form`];function Ir(e,t){if(typeof e!=`object`||!e||Array.isArray(e))throw Error(`visi: ${t} must be an object`);let n=e=>Error(`visi: in ${t}, ${e}`),r=e;for(let e of Object.keys(r))if(!Fr.includes(e))throw n(`there is no part named "${e}"`);let i=(e,t)=>{if(typeof t==`string`){if(!Pr(Kn,t))throw n(`no feeling named "${t}"`);return}let r=t;if(!(typeof r==`object`&&r&&[r.pleasure,r.arousal,r.dominance].every(e=>typeof e==`number`&&Number.isFinite(e))))throw n(`${e} must be a feeling's name or a point in pleasure, arousal and dominance`);if(r.until!==void 0&&r.until!==null&&!(typeof r.until==`number`&&Number.isFinite(r.until)))throw n(`${e}.until is ${$(r.until)}. It must be a time in milliseconds or null`)};r.feeling!==void 0&&r.feeling!==null&&i(`feeling`,r.feeling),r.restingMood!==void 0&&i(`restingMood`,r.restingMood);let{hold:a,activity:o,spikiness:s,form:c,figure:l,head:u,body:d}=r;if(a!==void 0){if(!(typeof a==`number`&&Number.isFinite(a)&&a>=0))throw n(`hold is ${$(a)}. It must be a number of seconds, 0 or more`);if(r.feeling===void 0||r.feeling===null)throw n(`hold needs a feeling to hold`)}if(o!==void 0&&!Ze.includes(o))throw n(`no activity named ${$(o)}`);if(s!==void 0&&!(typeof s==`number`&&Number.isFinite(s)))throw n(`spikiness is ${$(s)}. It must be a number`);if(c!==void 0&&c!==`figure`&&c!==`ball`)throw n(`no form named ${$(c)}`);if(l!==void 0&&!Pr(nn,l))throw n(`no figure named ${$(l)}`);if(u!==void 0&&!Pr(Ht,u))throw n(`no head named ${$(u)}`);if(d!==void 0&&!Pr(Kt,d))throw n(`no body named ${$(d)}`);let f=l===void 0?void 0:nn[l],p={head:u??f?.head,body:d??f?.body};if(p.head!==void 0&&p.body!==void 0&&!tn(p.head,p.body))throw n(Nr(p.head,p.body))}function Lr(e){return nr(e??`neutral`)}function Rr(e){let t=Mr(e??{}),n=e.ballWhileWorking??!0,r=Tr(e.colours),i={};if(e.presets!==void 0){if(e.presets===null||typeof e.presets!=`object`||Array.isArray(e.presets))throw Error(`visi: presets must be an object of presets by name`);for(let[t,n]of Object.entries(e.presets))Ir(n,`preset "${t}"`),i[t]={...n}}let a={head:t.head,body:t.body,restingMood:Lr(e?.restingMood),feeling:null,activity:`idle`,form:`figure`,spikiness:jr(e.spikiness??.3)},o=new Set,s=null,c={voice:null,over:w.over,settleAt:null,turn:0,asked:new Set},l=(e,t=w.over,n=!1)=>{e.activity!==void 0&&e.activity!==a.activity&&(c.voice=null,c.turn++),(e.feeling!==void 0||e.restingMood!==void 0&&a.feeling===null)&&(c.over=t,c.settleAt=n&&e.feeling?Date.now()+t*1e3:null),a={...a,...e};for(let e of o)e()},u=null,d=e=>(u&&clearTimeout(u),u=null,n?e===`working`?(a.form!==`ball`&&(u=setTimeout(()=>{u=null,l({form:`ball`})},v*1e3)),{activity:e}):{activity:e,form:a.activity===`working`?`figure`:a.form}:{activity:e}),f=e=>{e!==a.activity&&l(d(e))},p=(e,t)=>(s&&clearTimeout(s),s=null,e===null?{feeling:null}:(t!==null&&(s=setTimeout(()=>{s=null,l({feeling:null})},Math.max(0,t-Date.now()))),{feeling:{...nr(e),until:t}})),m={get state(){return a},subscribe(e){return o.add(e),()=>{o.delete(e)}},feel(e,t){let{hold:n,over:r,settleMotion:i}=t??{};if(r!==void 0&&!(typeof r==`number`&&Number.isFinite(r)))throw Error(`visi: in feel(), over is ${$(r)}. It must be a number of seconds`);if(i!==void 0&&typeof i!=`boolean`)throw Error(`visi: in feel(), settleMotion must be true or false`);let a=r===void 0?w.over:Math.min(w.most,Math.max(w.least,r));l(p(e,n===void 0?null:Date.now()+n*1e3),a,i)},setRestingMood(e){l({restingMood:nr(e)})},idle:()=>f(`idle`),listen:()=>f(`listening`),think:()=>f(`thinking`),speak:()=>f(`speaking`),work:()=>f(`working`),accent(e,t){if(e!==void 0&&!E.includes(e))throw Error(`visi: no accent named ${$(e)}. The accents are ${E.join(`, `)}`);let n=e=>Error(`visi: in accent(), ${e}`);if(t!==void 0&&(typeof t!=`object`||!t||Array.isArray(t)))throw n(`the settings must be an object with any of size, speed, side and lead`);let r=t??{};for(let e of Object.keys(r))if(!Or.includes(e))throw n(`there is no setting named "${e}". The settings are size, speed, side and lead`);let{size:i,speed:o,side:s,lead:l}=r;if(i!==void 0&&!(typeof i==`number`&&Number.isFinite(i)&&i>=0))throw n(`size is ${$(i)}. It must be a number, 0 or more`);if(o!==void 0&&!(typeof o==`number`&&Number.isFinite(o)&&o>0))throw n(`speed is ${$(o)}. It must be a number above 0`);if(s!==void 0&&s!==`left`&&s!==`right`)throw n(`side is ${$(s)}. It must be "left" or "right"`);if(l!==void 0&&!(typeof l==`number`&&Number.isFinite(l)&&l>=0))throw n(`lead is ${$(l)}. It must be a number of seconds, 0 or more`);if(a.form!==`figure`||!De(a.activity,e))return;let u={which:e??`any`,options:{}};i!==void 0&&(u.options.size=Math.min(Er,i)),o!==void 0&&(u.options.speed=o),s!==void 0&&(u.options.side=s===`left`?-1:1),l!==void 0&&(u.lead=Math.min(Dr,l));for(let e of c.asked)e(u)},voice(e){if(e!==null&&!(typeof e==`number`&&Number.isFinite(e)))throw Error(`visi: voice() was given ${$(e)}. It takes a number from 0 to 1, or null`);c.voice=e===null?null:jr(e)},form(e){u&&clearTimeout(u),u=null,l({form:e})},character(e){let{head:t,body:n}=Mr(e,a);l({head:t,body:n})},setSpikiness(e){l({spikiness:jr(e)})},load(e){let t;if(typeof e==`string`){if(!Pr(i,e))throw Error(`visi: no preset named "${e}"`);t=i[e]}else Ir(e,`load()`),t=e;let n=Mr(t,a);if(t.restingMood!==void 0&&(n.restingMood=nr(t.restingMood)),t.spikiness!==void 0&&(n.spikiness=jr(t.spikiness)),t.feeling!==void 0){let e=t.feeling!==null&&typeof t.feeling==`object`&&`until`in t.feeling?t.feeling.until??null:null,r=t.hold===void 0?e:Date.now()+t.hold*1e3;Object.assign(n,p(r!==null&&r<=Date.now()&&t.hold===void 0?null:t.feeling,r))}t.form===void 0?t.activity!==void 0&&t.activity!==a.activity&&Object.assign(n,d(t.activity)):(u&&clearTimeout(u),u=null,n.form=t.form,t.activity!==void 0&&(n.activity=t.activity)),l(n)}};return kr.set(m,{followPointer:e.followPointer??!0,feelings:r,live:c}),m}var zr={notice:9,bore:.9,rest:.45,lead:.07,focusRate:22,eyes:{hz:5,damping:.95},head:{hz:2.4,damping:.9,gain:1},body:{hz:1.3,damping:.95,gain:.45},tilt:.1,blinkGap:[1.4,3.6],leanIn:.35},Br=(e,t)=>e.pleasure===t.pleasure&&e.arousal===t.arousal&&e.dominance===t.dominance,Vr=e=>e*e*(3-2*e),Hr=e=>Math.min(1,Math.max(0,e));function Ur(e,t,n,r){if(!e?.isConnected||e.checkVisibility?.({checkVisibilityCSS:!0,checkOpacity:!0})===!1)return null;let i=e.getBoundingClientRect(),a=t.getBoundingClientRect();return!i.width||!i.height||!a.width||!a.height?null:sr({x:(i.left+i.width/2-a.left)*n.width/a.width,y:(i.top+i.height/2-a.top)*n.height/a.height},n,r)}function Wr(e,t){if(t==null)return e;let n=Date.now()-t;if(n<=0)return e;let r=1-.92*Vr(Hr(n/2e3));return{...e,bounce:e.bounce*r,tremble:e.tremble*r,dart:e.dart*r}}function Gr(e,t,n={}){let r=e.getContext(`webgl`,{antialias:!1,premultipliedAlpha:!0});if(!r)throw Error(`visi: WebGL is not available`);let i=Gn(r),l=Ar(t),u=l?.followPointer??!0,d=l?.feelings??he;if(d.calm.ramp.length!==Tt*3||d.calm.body.length!==Et*3)throw Error(`visi: a feeling's colours do not match the shader`);r.clearColor(0,0,0,0);let f=n,g=null,_=t=>{let n=e.getBoundingClientRect();g={x:t.clientX-n.left,y:t.clientY-n.top}},v=()=>{g=null},de=e=>{e.pointerType!==`mouse`&&(g=null)};window.addEventListener(`pointermove`,_),window.addEventListener(`pointerdown`,_),window.addEventListener(`pointerup`,de),document.documentElement.addEventListener(`pointerleave`,v),window.addEventListener(`blur`,v);let y=Oe(),fe=[],pe=[],me=l?.live.turn,b=()=>{me!==l?.live.turn&&(me=l?.live.turn,fe.length=0,pe.length=0,Be(y))},x=e=>{b(),fe.push(e)};l?.live.asked.add(x);let S={head:t.state.head,body:t.state.body},_e=er(d,Ht[S.head].feelings),C=fn(S),ve=C,ye=C,be=1,xe=new Uint8Array(6144),T=_n(C,xe);i.table(`uOutline`,0,T.width,T.height,T.bytes);let E=t.state.feeling??t.state.restingMood,D=tr(E,ge(he.calm),_e),De=ge(Wr(D,l?.live.settleAt)),O={...nt[t.state.activity]},k=ge(D),A=ge(k),j=0,M=0,N=[],P=[],F=Array(Et*4).fill(0),I={x:0,y:0,swirl:0},L=We(),R={x:0,y:0,swirl:0},je=Tn(),Me=Array(52).fill(0),Ne=Array(26).fill(0),z=dr(),B=lt(),Ie=mr(0,zr.blinkGap),ze=0,V=0,H=0,He=n=>{let _=t.state,v=f.still??!1,de=f.target,me=f.framing===`face`,x={...a,...f.params};b();let he=_.activity===`speaking`,ge=_.form===`figure`&&B.amount<.02;if(v)Ve(y),pe.length=0;else{if(!ge)Be(y),pe.length=0;else if(he||_.activity===`listening`){Fe(y,pe,E,n);for(let e of fe){let t=e.which===`any`?ke(y):e.which;Pe(y,pe,t,E,e.lead,e.options)}}Re(y,he&&ge?l?l.live.voice:null:0,Ae(E).size),Ue(y,n)}fe.length=0;let Oe=Ke(y),ze=n*(1-Oe);v||(H+=ze);let V={width:e.clientWidth,height:e.clientHeight},He=Math.min(window.devicePixelRatio||1,2),We=Math.round(V.width*He),qe=Math.round(V.height*He);(e.width!==We||e.height!==qe)&&(e.width=We,e.height=qe,r.viewport(0,0,We,qe)),(_.head!==S.head||_.body!==S.body)&&(S={head:_.head,body:_.body},ve=C,ye=fn(S),be=0,_e=er(d,Ht[S.head].feelings),tr(E,D,_e)),be<1&&(be=v?1:Math.min(1,be+n/ue),C=be>=1?ye:pn(ve,ye,Vr(be)),T=_n(C,xe),i.table(`uOutline`,0,T.width,T.height,T.bytes));let U=zr,Ze=de&&`current`in de,Qe=me?0:Yt,W=Ze?Ur(de.current,e,V,Qe):de;if(v||W&&!Ze){if(z=dr(),W&&Number.isFinite(W.x)&&Number.isFinite(W.y)){let e=Math.min(1,Math.max(-1,W.x)),t=Math.min(1,Math.max(-1,W.y));z.focus={x:e,y:t},z.head={x:e,y:t},z.body={x:e*U.body.gain,y:t*U.body.gain}}}else{Le(y)&&hr(Ie,H,U.blinkGap);let e=gr(Ie,H,U.blinkGap)?[0,0]:[1,1];pr(z,u?or(g,V,Qe):null,U,e,ce,n,W)}let $e=C.turn*Math.PI/180,et=Je(y,z.head.x),tt=et*$e,it=l?.live.over??w.over,G=_.feeling??_.restingMood;if(!Br(G,E)){let e=Math.hypot(G.pleasure-E.pleasure,G.arousal-E.arousal,G.dominance-E.dominance);E=G,tr(E,D,_e),v||(M+=ae.kick*D.pop*Math.min(1,e/oe)*Math.min(1,se/it))}let at=nt[_.activity],ot=Wr(D,l?.live.settleAt);if(v)we(De,ot),Te(O,at),j=0,M=0;else{Ce(De,ot,n,it),Se(O,at,n,w.over);let e=2*Math.PI*ae.hz,t=Math.max(1,Math.ceil(n*120));for(let r=0;r<t;r++)M+=(-e*e*j-2*ae.damping*e*M)*(n/t),j+=n/t*M}rt(De,O,k),v||_t(I,k,x.flow,y,ze),Xe(k,y,A),Ge(y,L),vt(I,L,R);let st=k.bounce*Math.abs(Math.sin(H*5.2)),ct=k.tremble*Math.sin(H*41)*(.6+.4*Math.sin(H*7.3)),K=k.dart*Math.tanh(5*Math.sin(H*2.3))*(.75+.25*Math.sin(H*.9)),lt=Math.exp(.16*j+.05*st);i.set(`uRes`,We,qe),i.set(`uRange`,T.headRange,T.bodyRange),i.set(`uHead`,C.wide,C.half,C.pivot,C.depth),i.set(`uDrift`,C.drift*C.wide),i.set(`uBody`,C.top,C.base,C.neck,C.widest);let ut=[tt,z.head.y*$e*.6-A.nod,z.tilt+A.roll];i.set(`uTurn`,...ut),i.set(`uOpen`,z.openLeft,z.openRight);let dt=(z.gaze.x+A.gazeX+K)*ee.x*C.wide,ft=(z.gaze.y+A.gazeY+.3*K)*ee.y*C.half;i.set(`uGaze`,dt,ft),i.set(`uSway`,z.body.x*te+Ye(y)),i.set(`uReach`,et*re.x+.0035*ct,z.head.y*re.y+A.lift+.016*st+.02*j),i.set(`uZoom`,1+ne*U.leanIn*z.interest+A.lean);let q=C.eyes,pt=A.eyeSize*A.eyeWide*(1+Math.max(A.uneven,0));i.set(`uEye`,q.x,q.y,q.halfWide,q.halfTall),i.set(`uPill`,q.pill),i.set(`uEyeSize`,A.eyeSize*Math.min(1,gn(C,Math.abs(dt))/Math.max(pt,.001))),i.set(`uEyeForm`,A.eyeWide,A.eyeTall,(q.swing*A.eyeTilt-q.tilt)*Math.PI/180,A.uneven),i.set(`uLids`,A.lidTop,A.lidTopLean,A.lidBottom,A.lidBottomLean);let mt=Hr(_.spikiness),ht=Math.min(1,mt/c);i.set(`uFur`,le*x.fur*k.fur*mt*L.fur),i.set(`uShow`,ht,ht),i.set(`uRag`,k.furRag);let bt=k.headWide/Math.sqrt(lt),Ct=k.headTall*lt;i.set(`uWide`,bt,k.shoulders),i.set(`uChin`,Hr((x.chin+k.chin-o)/(1-o))),i.set(`uTall`,Ct),i.set(`uSag`,A.sag-.012*st),i.set(`uFlowed`,R.x,R.y,R.swirl);let Tt=Math.hypot(k.flowX,k.flowY)||1;i.set(`uFlow`,k.flowX/Tt,k.flowY/Tt,k.swirl),i.setList(`uRamp`,3,Ee(k.ramp,H,ie.swing,N,k.hue)),i.setList(`uPatchColor`,3,Ee(k.body,H+40,ie.swing,P,k.hue));let Et=Math.sqrt(Math.min(1.2,C.widest/m));for(let e=0;e<p.length;e++){let t=p[e];F[e*4]=t.x*C.widest+ie.wander*Math.sin(R.x*1.3+R.swirl*.8+e*2.1),F[e*4+1]=C.top-t.depth+ie.wander*Math.sin(R.y*1.3+R.swirl*.8+e*1.7+1.57),F[e*4+2]=t.radius*Et}i.setList(`uPatch`,4,F),i.set(`uSlide`,ie.slide),i.set(`uGlow`,x.glow*k.glow),i.set(`uSoft`,x.soft),i.set(`uBreath`,Math.sin(H*1.3));let Dt=Math.hypot(z.headSpeed.x,z.headSpeed.y),Ot=xt(k,x.waveLength,x.spikeSize),kt=Ot.length;gt(B,_.form===`ball`,null,v,z.interest,Dt,k.furPace*(1-Oe),kt,k.furUp,k.furOften,n,x.spins>0?1/x.spins:0,Ot.rag,Ot.gap),v||St(y,B,k,Ot,n);let J=h.radius*x.ballSize,[At,jt]=B.waves;i.set(`uBall`,B.amount),zn(je,D,H,C,bt,Ct,Math.min(1,mt/s),v,n);let Mt=Math.min(1,Math.max(0,B.amount/.3)),Nt=Bn(je,C,ut,bt,Ct,1-Mt*Mt*(3-2*Mt),Me,Ne),Y=me?wt(V,C,{amount:B.amount,radius:J,feel:k,spikiness:mt}):null;i.set(`uFace`,+!!me),i.set(`uUnit`,(Y?.unit??ir(V))*He),i.set(`uLift`,Y?.lift??.15),i.setList(`uBlob`,4,Me),i.setList(`uBlobFat`,2,Ne),i.set(`uBlobs`,Nt<0?0:1,.003+.02*Math.max(Nt,0)),i.set(`uSpin`,B.turned*x.spins*2*Math.PI),i.set(`uBallR`,J);let Pt=Math.min(1,h.eyeReach*J/(q.x+q.halfWide),h.eyeReach*J/(h.eyeRise*J+q.halfTall)),Ft=Math.min(h.eyeRise*J,Math.max(-h.eyeRise*J,q.y*Pt));i.set(`uBallEye`,Pt,Ft/Pt),i.set(`uWobble`,B.wobble),i.set(`uClock`,H),i.set(`uWaveA`,At.x,At.y,At.z,yt(At,L)),i.set(`uWaveB`,jt.x,jt.y,jt.z,yt(jt,L)),i.set(`uSpike`,h.spikeGap*x.spikeSize*k.furFine,J*h.spikeHeight*mt*(.8+.2*z.interest)*(.6+.4*Math.min(k.fur,1.5)),kt),r.clear(r.COLOR_BUFFER_BIT),r.drawArrays(r.TRIANGLES,0,3)},qe=e=>{let t=Math.min((e-(V||e))/1e3,.1);V=e,He(t),ze=requestAnimationFrame(qe)};return ze=requestAnimationFrame(qe),{update(e){f=e},destroy(){cancelAnimationFrame(ze),l?.live.asked.delete(x),window.removeEventListener(`pointermove`,_),window.removeEventListener(`pointerdown`,_),window.removeEventListener(`pointerup`,de),document.documentElement.removeEventListener(`pointerleave`,v),window.removeEventListener(`blur`,v)}}}var Kr=`(prefers-reduced-motion: reduce)`;function qr(e){let t=window.matchMedia(Kr);return t.addEventListener(`change`,e),()=>t.removeEventListener(`change`,e)}function Jr({visi:e,target:t,framing:n,still:a,className:o,style:s,label:c=`A figure with two glowing eyes`}){let l=(0,r.useRef)(null),u=(0,r.useRef)(null),d=(0,r.useSyncExternalStore)(qr,()=>window.matchMedia(Kr).matches,()=>!1),f={target:t,framing:n,still:a||d},p=(0,r.useRef)(f);return(0,r.useEffect)(()=>{let t=l.current;if(t){try{u.current=Gr(t,e,p.current)}catch(e){console.error(e);return}return()=>{u.current?.destroy(),u.current=null}}},[e]),(0,r.useEffect)(()=>{p.current=f,u.current?.update(f)}),(0,i.jsx)(`canvas`,{ref:l,role:`img`,"aria-label":c,className:o,style:{display:`block`,width:`100%`,height:`100%`,touchAction:`none`,...s}})}export{Rr as n,Jr as t};