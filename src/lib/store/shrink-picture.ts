/** Plain arithmetic on pixels for light-picture.server.ts: no codec here, so it is tested without one. */
export type Pixels={data:Uint8ClampedArray;width:number;height:number};

/** The size a JPEG file states in its frame header, or null when it is not one. */
export function jpegSize(b:Uint8Array):{width:number;height:number}|null{
 if(b[0]!==0xff||b[1]!==0xd8)return null;
 for(let i=2;i+9<b.length;){
  if(b[i]!==0xff)return null;
  const m=b[i+1]!;
  if(m===0xff){i++;continue;}
  if(m>=0xc0&&m<=0xcf&&m!==0xc4&&m!==0xc8&&m!==0xcc)return {height:b[i+5]!<<8|b[i+6]!,width:b[i+7]!<<8|b[i+8]!};
  i+=2+(b[i+2]!<<8|b[i+3]!);
 }
 return null;
}

const lanczos=(x:number)=>{if(x===0)return 1;if(Math.abs(x)>=3)return 0;const p=Math.PI*x;return 3*Math.sin(p)*Math.sin(p/3)/(p*p);};
/** For each new pixel: the first old pixel it is made of, and how much of each. */
function weights(from:number,to:number){
 const scale=from/to,reach=3*scale;
 return Array.from({length:to},(_,i)=>{
  const mid=(i+.5)*scale,a=Math.max(0,Math.floor(mid-reach)),b=Math.min(from,Math.ceil(mid+reach)),w=new Float32Array(b-a);
  let sum=0;
  for(let j=a;j<b;j++)sum+=w[j-a]=lanczos((j+.5-mid)/scale);
  for(let j=0;j<w.length;j++)w[j]!/=sum;
  return {a,w};
 });
}
/** The picture at `width`, sharp (Lanczos, the same way the studio makes its small files); a picture that is not wider stays as it is. */
export function shrink(p:Pixels,width:number):Pixels{
 if(width>=p.width)return p;
 const height=Math.max(1,Math.round(p.height*width/p.width)),across=weights(p.width,width),down=weights(p.height,height);
 const mid=new Float32Array(width*p.height*3),out=new Uint8ClampedArray(width*height*4);
 for(let y=0,o=0;y<p.height;y++){
  const row=y*p.width*4;
  for(let x=0;x<width;x++,o+=3){
   const {a,w}=across[x]!;let r=0,g=0,b=0;
   for(let j=0,i=row+a*4;j<w.length;j++,i+=4){const k=w[j]!;r+=p.data[i]!*k;g+=p.data[i+1]!*k;b+=p.data[i+2]!*k;}
   mid[o]=r;mid[o+1]=g;mid[o+2]=b;
  }
 }
 const line=new Float32Array(width*3);
 for(let y=0,o=0;y<height;y++){
  const {a,w}=down[y]!;line.fill(0);
  for(let j=0;j<w.length;j++){const k=w[j]!,from=(a+j)*width*3;for(let i=0;i<line.length;i++)line[i]!+=mid[from+i]!*k;}
  for(let x=0;x<width;x++,o+=4){out[o]=line[x*3]!;out[o+1]=line[x*3+1]!;out[o+2]=line[x*3+2]!;out[o+3]=255;}
 }
 return {data:out,width,height};
}
