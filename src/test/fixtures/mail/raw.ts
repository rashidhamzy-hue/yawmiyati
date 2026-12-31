/** Builds one raw e-mail the way a mail server hands it over, so that every written example goes through the real reader too. Invented people only. */
export type RawOptions={from?:string;name?:string;subject?:string;text?:string;html?:string;id?:string;auth?:"pass"|"fail"|"none"|"missing"|"forged";headers?:Record<string,string>;files?:string[];encode?:"base64"|"quoted-printable"|"8bit";fromHeader?:string};
const utf8=(s:string)=>new TextEncoder().encode(s);
const b64=(b:Uint8Array)=>{let s="";for(const x of b)s+=String.fromCharCode(x);return btoa(s);};
const word=(s:string)=>/^[\x20-\x7e]*$/.test(s)?s:`=?UTF-8?B?${b64(utf8(s))}?=`;
const qp=(s:string)=>[...utf8(s)].map(b=>b===10?"\r\n":b===61||b>126||b<32?"="+b.toString(16).toUpperCase().padStart(2,"0"):String.fromCharCode(b)).join("").replace(/[^\r\n]{70}(?=[^\r\n])/g,m=>{const cut=/=[0-9A-F]?$/.exec(m)?.index??70;return m.slice(0,cut)+"=\r\n"+m.slice(cut);});
export function raw(o:RawOptions):Uint8Array{
 const from=o.from??"customer@gmail.example",domain=from.split("@")[1]??"x.example",how=o.encode??"base64",auth=o.auth??"pass",lines:string[]=[];
 const result=(r:string)=>`mx.cloudflare.net; dkim=${r} header.d=${domain}; dmarc=${r} header.from=${domain} policy.dmarc=none; spf=${r} smtp.mailfrom=${from}`;
 if(auth==="pass"||auth==="fail"||auth==="none")lines.push("Authentication-Results: "+result(auth));
 if(auth==="forged")lines.push("Authentication-Results: mx.elsewhere.example; dmarc=fail","Authentication-Results: "+result("pass"));
 lines.push("From: "+(o.fromHeader??(o.name?`${word(o.name)} <${from}>`:from)),"To: hi@shop.example","Subject: "+word(o.subject??""),`Message-ID: ${o.id??`<${Math.abs([...(o.text??"")+from+(o.subject??"")].reduce((n,c)=>(n*31+c.charCodeAt(0))|0,7))}@${domain}>`}`,"Date: Thu, 31 Dec 2026 10:00:00 +0300","MIME-Version: 1.0");
 for(const [k,v] of Object.entries(o.headers??{}))lines.push(k+": "+v);
 const part=(type:string,body:string)=>[`Content-Type: ${type}; charset=utf-8`,`Content-Transfer-Encoding: ${how}`,"",how==="base64"?b64(utf8(body)).replace(/.{76}/g,"$&\r\n"):how==="8bit"?body:qp(body)].join("\r\n");
 const bodies=[...(o.text!==undefined||o.html===undefined?[part("text/plain",o.text??"")]:[]),...(o.html!==undefined?[part("text/html",o.html)]:[])],files=(o.files??[]).map(f=>`Content-Type: application/octet-stream; name="${f}"\r\nContent-Disposition: attachment; filename="${f}"\r\nContent-Transfer-Encoding: base64\r\n\r\nQUJD`);
 const all=[...bodies,...files],text=all.length===1?lines.join("\r\n")+"\r\n"+all[0]:lines.join("\r\n")+`\r\nContent-Type: multipart/${files.length?"mixed":"alternative"}; boundary="b1x"\r\n\r\n`+all.map(p=>"--b1x\r\n"+p+"\r\n").join("")+"--b1x--\r\n";
 return utf8(text);
}
