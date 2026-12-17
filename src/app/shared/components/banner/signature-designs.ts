import {signatureLinks} from '../social-links';

// La versión evita que Gmail reutilice el GIF anterior desde su caché.
export const signatureLogo = '/brand/trotapie.gif?v=6d6c5e54';

export const signatureDesigns = [
  {id:'horizon',label:'Horizonte'},
  {id:'breeze',label:'Brisa'},
  {id:'ticket',label:'Pase de abordar'},
  {id:'night',label:'Esmeralda'},
  {id:'atlas',label:'Atlas'},
  {id:'original',label:'Original'},
] as const;
export type SignatureDesign = typeof signatureDesigns[number]['id'];

interface SignatureContent {
  name:string; role:string; email:string; phone:string; digits:string;
  site:string; qrDestination:string; image:(path:string)=>string;
}

// Las tablas y los estilos en línea se comparten entre la vista previa y Gmail.
export function travelDesign(design:Exclude<SignatureDesign,'original'>, data:SignatureContent) {
  const dark=design==='night', ticket=design==='ticket', atlas=design==='atlas';
  const horizon=design==='horizon', breeze=design==='breeze';
  const green='#00543f', gold='#edbd54', ink=dark?'#ffffff':'#242a28';
  const route=(color:string)=>`<div style="padding:8px 0;color:${color};font:22px/25px Arial,sans-serif;text-align:center"><span style="display:inline-block;width:64%;height:13px;border-top:2px dashed ${color};border-radius:70% 100% 0 0"></span> ✈</div>`;
  const table='role="presentation" cellpadding="0" cellspacing="0" border="0"';
  const img=(file:string,w:number,h:number,alt='',style='')=>
    `<img src="${data.image(`/signature/${file}.png`)}" alt="${alt}" width="${w}" height="${h}" style="display:block;border:0;${style}">`;
  const link=(url:string,body:string,style='')=>
    `<a href="${url}" target="_blank" rel="noopener noreferrer" style="color:${ink};text-decoration:none;${style}">${body}</a>`;
  const tagline='Contigo, en cada viaje';
  const button=link(data.site,'Conoce más &nbsp;↗',`display:inline-block;background-color:${breeze?'#eaf3ed':dark?'#003728':green};color:${breeze?green:'#fff'};padding:6px 14px;border-radius:22px;font:bold 12px Arial,sans-serif;${dark?`border:1px solid ${gold}`:''}`);
  const logoPath=dark?'/brand/trotapie-esmeralda.gif':signatureLogo;
  const logo=link(data.site,`<img src="${data.image(logoPath)}" alt="Trotapie" width="144" height="81" style="display:block;margin:auto;border:0">`);
  const brand=atlas
    ? `<div style="padding-top:14px;border:1px solid #e2ebe8;border-bottom:8px solid #deece7;border-radius:26px;overflow:hidden;background:#fff;box-shadow:0 6px 14px #dae5e1">${logo}${route(green)}</div>`
    : logo+(horizon?`<div style="margin-top:12px;font:9px Arial,sans-serif;letter-spacing:1px;color:${green}">CONTIGO, EN CADA VIAJE</div>`:
      breeze?`<div style="margin:10px 6px 0;padding:5px 0;border-radius:20px;background:#eaf3ed;color:${green};font:italic 12px Arial,sans-serif">${tagline}</div>`:'');
  const contact=(icon:string,label:string,url:string,body:string)=>`<tr>
    <td width="17" style="padding:3px 8px 3px 0">${img(icon+(dark?'-gold':''),16,16,label,atlas?'padding:2px 6px;background:#eef4f1;border-radius:7px':'')}</td>
    <td style="font:12px/16px Arial,sans-serif;overflow-wrap:anywhere;word-break:break-word">${link(url,body)}</td></tr>`;
  const details=`
    ${atlas?`<div style="font:bold italic 14px Arial,sans-serif;color:${green};margin-bottom:10px">${tagline}</div>`:''}
    <div style="font:bold 25px/28px Arial,sans-serif;letter-spacing:-.6px;color:${dark?'#fff':green};overflow-wrap:anywhere">${data.name}</div>
    <div style="font:15px/21px Arial,sans-serif;color:${dark?gold:'#626a67'};${dark?'letter-spacing:3px;text-transform:uppercase':''}">${data.role}</div>
    <div style="width:40px;border-top:2px solid ${gold};margin:6px 0 9px"></div>
    <table ${table}>
      ${data.email?contact('mail','Correo',`mailto:${data.email}`,data.email):''}
      ${data.digits?contact('whatsapp','WhatsApp',`https://wa.me/${data.digits}`,data.phone):''}
      ${contact('pin','Ubicación',signatureLinks[5].url,'México')}
      ${contact('globe','Sitio web',data.site,'www.trotapie.com')}
    </table>`;
  const size=horizon?30:atlas?31:25;
  const order=horizon?[2,3,1,4,0,5]:atlas?[0,1,2,3,4,5]:[0,1,2,3,4];
  const cells=order.map(index=>{
    const {url,icon,name}=signatureLinks[index];
    const file=`${dark?'night':atlas?'line':'mint'}-${icon}`;
    return `<td style="padding:${horizon?'4px 5px':atlas?'0 4px':'0 3px'}">${link(url,img(file,size,size,name))}</td>`;
  });
  const social=`<table ${table} style="margin:auto"><tr>${cells.map((cell,i)=>horizon&&i&&i%2===0?'</tr><tr>'+cell:cell).join('')}</tr></table>`;
  const middle=ticket?`<div style="width:72px;margin:0 auto 14px;border:4px double #daded8;border-radius:50%;font:40px/72px Arial,sans-serif;color:#daded8">✈</div>${social}`:
    dark?`${route(gold)}${social}<div style="padding-top:14px">${button}</div>`:
    `<div style="padding:10px 4px;border-left:1px solid #dfd9c6;border-right:1px solid #dfd9c6">${social}</div>`;
  const qr=link(data.qrDestination,img('qr-compact',130,120,'QR de Trotapie',`margin:0 auto;${dark?'box-shadow:0 0 0 2px #edbd54':''}`));
  const scan='Escanea y descubre';
  const right=ticket?`<div style="background:${green};color:white;border-radius:18px;font:bold 10px Arial,sans-serif;padding:6px 0;margin:0 5px 8px">✈ &nbsp; ESCANEA Y DESCUBRE</div>${qr}`:
    `${atlas?route(green):''}${qr}<div style="margin-top:7px;color:${ink};font:11px Arial,sans-serif">${dark||atlas?scan:button}</div>`;
  const columns=atlas?3:4;
  const strip=(body:string)=>`<tr><td colspan="${columns}" style="font-size:0;line-height:0">${body}</td></tr>`;
  const wave=`<div style="height:${atlas?48:31}px;background-color:${green};border-top:${atlas?6:3}px solid ${gold};border-radius:${breeze?'80% 55% 0 0':'100% 0 0 0'}"></div>`;
  const foot=atlas?`<tr><td align="center">${button}</td><td align="center">${social}</td><td valign="bottom" height="68">${wave}</td></tr>`:
    horizon||breeze?strip(`<table ${table} width="100%"><tr><td width="44%" valign="middle">${horizon?`<div style="height:10px;border-top:2px solid ${gold};border-radius:100% 60% 0 0"></div>`:''}</td><td>${wave}</td></tr></table>`):
    `<tr><td colspan="4" style="background-color:${dark?'#003728':'#00634c'};border-top:1px solid ${dark?gold:green}">
      <table ${table} width="100%"><tr>
        <td width="150" align="center" style="color:${dark?gold:'#fff'};font:20px/40px Arial,sans-serif">┄ ┄ ┄ ✈</td>
        <td align="center" style="color:white;font:${dark?'italic 15px':'bold 12px'} Arial,sans-serif;letter-spacing:${dark?'1px':'2px'}">${dark?tagline:tagline.toUpperCase()}</td>
        <td width="150" align="center" style="color:${gold};font:bold italic 28px/40px Arial,sans-serif;letter-spacing:4px">///</td>
      </tr></table></td></tr>`;
  return `<table ${table} width="700" style="width:700px;border-collapse:separate;border-radius:${breeze?0:19}px;overflow:hidden;background-color:${dark?'#003728':ticket?'#fbfaf6':'#fff'};border:1px solid ${dark?gold:breeze?'#fff':'#e0e5e2'};font:13px Arial,sans-serif">
    ${ticket||dark?strip(`<div style="width:${ticket?'76%':'100%'};height:${ticket?13:7}px;background-color:${dark?gold:green};border-radius:0 0 100% 0;border-bottom:2px solid ${gold}"></div>`):''}
    <tr>
      <td align="center" valign="middle" width="${ticket||dark?150:180}" style="padding:12px 9px">${brand}</td>
      <td valign="middle" style="padding:${ticket||dark?10:22}px 9px">
        <div style="border-left:1px solid ${gold};padding-left:15px">${details}</div>
      </td>
      ${atlas?'':`<td align="center" valign="middle" width="${horizon?105:166}" style="padding:6px 4px">${middle}</td>`}
      <td align="center" valign="middle" width="${atlas?220:ticket?166:150}" style="padding:6px;${ticket?'border-left:2px dashed #b8b4aa':dark?'border-left:1px solid #edbd54':''}">${right}</td>
    </tr>${foot}</table>`;
}
