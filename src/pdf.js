/* PDF: Jede Seite wird auf ein Canvas gemalt und als JPEG in ein schlichtes PDF gelegt. book = [{title, items:[{by, name, t | ink}]}] */
const PW=1240,PH=1754;
const crayImg=i=>new Promise(r=>{const m=new Image();m.onload=()=>r(m);m.onerror=()=>r(null);m.src='data:image/svg+xml,'+encodeURIComponent(cray(i,'','width="80" height="230"').replace('<svg','<svg xmlns="http://www.w3.org/2000/svg"'))});
const fitText=(x,t,cx,cy,w,h,max)=>{for(let f=max;;f-=4){x.font=`${f}px "Lilita One",sans-serif`;const l=[];let s='';for(const wd of t.split(/\s+/)){let q=wd;if(s&&x.measureText(s+' '+q).width>w){l.push(s);s=''}while(f<=20&&x.measureText(q).width>w){let n=q.length;while(n>1&&x.measureText(q.slice(0,n)).width>w)n--;if(n<1||n==q.length)break;l.push(q.slice(0,n));q=q.slice(n)}s=s?s+' '+q:q}l.push(s);
 if(f<=20||l.length*f*1.15<=h&&l.every(a=>x.measureText(a).width<=w)){x.textAlign='center';x.textBaseline='middle';l.forEach((a,i)=>x.fillText(a,cx,cy+(i-(l.length-1)/2)*f*1.15));return}}};
const box=(x,a,b,w,h,r)=>{x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()};
const makePdf=async book=>{await Promise.all(['40px "Lilita One"','800 30px Nunito'].map(f=>document.fonts.load(f).catch(()=>{})));
 const cv=document.createElement('canvas');cv.width=PW;cv.height=PH;const x=cv.getContext('2d'),pages=[],pics={};
 for(const m of book)for(let o=0;o<m.items.length;o+=6){const part=m.items.slice(o,o+6),rows=m.items.length>4?3:2,sz=rows==3?430:540,rh=rows==3?510:660;
  x.fillStyle='#ffd02e';x.fillRect(0,0,PW,PH);x.fillStyle='#21184f';fitText(x,m.title+(o?' (Fortsetzung)':''),PW/2,100,PW-120,110,76);
  for(let i=0;i<part.length;i++){const c=part[i],cx=PW/4+(i%2)*PW/2,l=cx-sz/2,y=190+(i>>1)*rh;
   const im=pics[c.by]??=await crayImg(c.by);if(im)x.drawImage(im,l+6,y,20,57);
   x.fillStyle='#21184f';x.font='800 30px Nunito,sans-serif';x.textAlign='left';x.textBaseline='middle';x.fillText(`${o+i+1}. ${c.name}`,l+38,y+30,sz-40);
   x.save();x.fillStyle='#fff';box(x,l,y+62,sz,sz,24);x.fill();x.clip();
   if(c.ink){x.translate(l,y+62);x.scale(sz/1000,sz/1000);for(const s of c.ink)line(x,s)}else{x.fillStyle='#21184f';fitText(x,c.t,cx,y+62+sz/2,sz-50,sz-50,64)}x.restore()}
  const b=await new Promise(r=>cv.toBlob(r,'image/jpeg',.88));pages.push(await b.arrayBuffer())}
 const out=[],pos=[];let len=0;const add=d=>{const b=typeof d=='string'?new TextEncoder().encode(d):new Uint8Array(d);out.push(b);len+=b.length},obj=(n,d)=>{pos[n]=len;add(`${n} 0 obj\n${d}`)};
 add('%PDF-1.4\n');obj(1,'<</Type/Catalog/Pages 2 0 R>>\nendobj\n');obj(2,`<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_,i)=>3+i*3+' 0 R').join(' ')}]>>\nendobj\n`);
 pages.forEach((p,i)=>{const n=3+i*3,c='q 595 0 0 842 0 0 cm /I Do Q';obj(n,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</XObject<</I ${n+1} 0 R>>>>/Contents ${n+2} 0 R>>\nendobj\n`);
  obj(n+1,`<</Type/XObject/Subtype/Image/Width ${PW}/Height ${PH}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${p.byteLength}>>\nstream\n`);add(p);add('\nendstream\nendobj\n');obj(n+2,`<</Length ${c.length}>>\nstream\n${c}\nendstream\nendobj\n`)});
 const at=len;add(`xref\n0 ${pos.length}\n0000000000 65535 f \n`+pos.slice(1).map(p=>String(p).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<</Size ${pos.length}/Root 1 0 R>>\nstartxref\n${at}\n%%EOF`);
 return new Blob(out,{type:'application/pdf'})};
let pdfBtn=null,pdfWait=0;const PDFT='Alle Mappen als PDF';
const pdfFail=()=>{if(pdfBtn){pdfBtn.disabled=false;pdfBtn.textContent='Hat nicht geklappt. Nochmal versuchen'}};
const pdfBusy=b=>{pdfBtn=b;b.disabled=true;b.textContent='PDF wird erstellt …'};
const savePdf=async book=>{clearTimeout(pdfWait);const b=pdfBtn;try{const d=new Date(),name=`Kritzelpost-${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}.pdf`,file=new File([await makePdf(book)],name,{type:'application/pdf'});
 if(b){b.disabled=false;b.textContent=PDFT}
 /* Als Symbol auf dem iPhone gibt es keine Downloads, dort öffnet ein zweiter Tipp das Teilen-Menü. */
 if(navigator.standalone&&navigator.canShare?.({files:[file]})&&b?.isConnected){b.removeAttribute('data-a');b.textContent='PDF ist fertig: sichern';b.onclick=()=>navigator.share({files:[file]}).catch(()=>{});return}
 const a=document.createElement('a'),u=a.href=URL.createObjectURL(file);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}catch(e){console.error(e);pdfFail()}};
acts.pdf=(x,b)=>{pdfBusy(b);savePdf(S.book)};
