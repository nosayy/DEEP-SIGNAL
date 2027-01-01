export class UnderwaterAudio{
 constructor(){this.ctx=null;this.enabled=true;this.last=0;this.amb=null}
 start(){if(this.ctx){this.ctx.resume().catch(()=>{});return}try{this.ctx=new (window.AudioContext||window.webkitAudioContext)();let ctx=this.ctx,b=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate),d=b.getChannelData(0);let q=0;for(let i=0;i<d.length;i++){q=.965*q+.035*(Math.random()*2-1);d[i]=q*2.7}let src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();src.buffer=b;src.loop=true;f.type='lowpass';f.frequency.value=240;g.gain.value=.18;src.connect(f).connect(g).connect(ctx.destination);src.start();this.amb=g;ctx.resume()}catch{}}
 toggle(){this.enabled=!this.enabled;if(this.amb)this.amb.gain.value=this.enabled?.18:0;return this.enabled}
 tone(freq=440,d=.13,vol=.09){if(!this.enabled||!this.ctx)return;let c=this.ctx,t=c.currentTime,o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(80,freq*.72),t+d);g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(vol,t+.02);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(c.destination);o.start();o.stop(t+d+.03)}
 event(s){if(s.eventId===this.last)return;this.last=s.eventId;this.tone(s.status==='complete'?680:450,.28);if(s.doorOpen)this.tone(220,.45,.04)}
}
