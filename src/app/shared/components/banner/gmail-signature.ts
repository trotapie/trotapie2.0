import type { EmpleadoFirma } from '../../../data/queries/cotizaciones.service';
import {supabaseConfig} from '../../../../environments/environment.generated';
import { signatureLinks } from '../social-links';
import { signatureLogo, travelDesign, type SignatureDesign } from './signature-designs';

export const qrDestination = 'https://qr-tp.vercel.app/r/trotapie';

const assets = `${new URL(supabaseConfig.supabaseUrl).origin}/storage/v1/object/public/firmas/v1`;

export async function copySignature(employee:EmpleadoFirma, design:SignatureDesign) {
  const {html,text,images}=gmailSignature(employee,design);
  // Comprobar las mismas URL públicas que recibirá Gmail.
  const ready=Promise.all(images.map(async url=>{
    const img=new Image();
    img.src=url;
    try{
      await img.decode();
      return null;
    }catch{
      return new URL(url).pathname.split('/').pop();
    }
  })).then(results=>results.find(Boolean));
  const content=async(value:string,type:string)=>{
    const missing=await ready;
    if(missing)throw new Error(missing);
    return new Blob([value],{type});
  };
  // Safari requiere iniciar la escritura dentro del gesto de usuario.
  try{
    await navigator.clipboard.write([new ClipboardItem({
      'text/html':content(html,'text/html'),
      'text/plain':content(text,'text/plain')
    })]);
  }catch{
    const missing=await ready;
    throw new Error(missing?`No se pudo cargar ${missing}. Recarga la página e intenta de nuevo.`:
      'No pudimos copiar la firma. Revisa los permisos del portapapeles del navegador.');
  }
}

function escapeHtml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

// Gmail conserva tablas y estilos en línea, pero no los estilos del componente Angular.
export function gmailSignature(employee: EmpleadoFirma, design:SignatureDesign='original', preview=false) {
  const site = 'https://www.trotapie.com';
  const images: string[] = [];
  function image(path: string) {
    const isIcon=path.startsWith('/signature/')&&!path.startsWith('/signature/qr');
    const url = assets + (preview && isIcon ? path.replace(/\.png$/,'.svg') : path);
    images.push(url);
    return url;
  }
  const email = escapeHtml(employee.email?.trim() || '');
  const phone = employee.telefono?.trim() || '';
  const digits = phone.replace(/\D/g, '');
  const text = [employee.nombre, employee.cargo, employee.email, phone, site].filter(Boolean).join('\n');
  if(design!=='original'){
    const html=travelDesign(design,{
      name:escapeHtml(employee.nombre), role:escapeHtml(employee.cargo||'Tu asesor de viajes'),
      email,phone:escapeHtml(phone),digits,site,qrDestination,image
    });
    return {html,text,images};
  }
  const icons = signatureLinks.map(({name,icon,url}) =>
    `<td style="padding-right:6px"><a href="${url}"><img src="${image(`/signature/${icon}.png`)}" width="40" height="40" alt="${name}" style="display:block;border:0"></a></td>`
  ).join('');
  function contact(icon: string, label: string, href: string, value: string) {
    return `<tr>
      <td width="17" style="padding:5px 8px 5px 0"><img src="${image(`/signature/${icon}.png`)}" width="17" height="17" alt="${label}" style="display:block;border:0"></td>
      <td style="font:13px/18px Arial,sans-serif;word-break:break-word"><a href="${href}" style="color:#232824;text-decoration:none">${value}</a></td>
    </tr>`;
  }
  const html = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:640px;background-color:#fff;font:13px Arial,sans-serif;color:#232824;border:1px solid #e6e4dc;border-radius:20px;border-collapse:separate;overflow:hidden">
    <tr>
      <td align="center" valign="middle" width="150" style="padding:16px 10px">
        <a href="${site}"><img src="${image(signatureLogo)}" width="144" height="81" alt="Trotapie" style="display:block;border:0"></a>
        <a href="${site}" style="display:inline-block;margin-top:12px;padding:9px 15px;border:1px solid #e6e4dc;border-radius:24px;background-color:#f8f7f5;color:#006b4f;text-decoration:none;font:12px Arial,sans-serif">Conoce más &nbsp;↗</a>
      </td>
      <td valign="middle" style="padding:22px 8px 12px 0">
        <div style="padding-left:16px;border-left:1px solid #e6e4dc;font:13px/18px Arial,sans-serif;overflow-wrap:anywhere">
        <div style="font-size:10px;letter-spacing:1px;color:#646b66">CONTIGO, EN CADA VIAJE</div>
        <div style="font-size:22px;line-height:26px;font-weight:bold;color:#006b4f;padding:8px 0 4px">${escapeHtml(employee.nombre)}</div>
        <div style="color:#646b66;padding-bottom:12px">${escapeHtml(employee.cargo || 'Tu asesor de viajes')}</div>
        <table role="presentation" cellpadding="0" cellspacing="0" border="0">
          ${email ? contact('mail','Correo',`mailto:${email}`,email) : ''}
          ${digits ? contact('whatsapp','WhatsApp',`https://wa.me/${digits}`,escapeHtml(phone)) : ''}
        </table>
        </div>
      </td>
      <td align="center" width="180" style="padding:12px 8px 0">
        <a href="${qrDestination}" style="font-size:11px;color:#646b66;text-decoration:none"><img src="${image('/signature/qr.png')}" width="180" height="152" alt="QR de Trotapie" style="display:block;border:0">Escanea y descubre</a>
      </td>
    </tr>
    <tr><td colspan="3">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td width="276" style="padding:12px 0 16px 16px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>${icons}</tr></table></td>
        <td valign="bottom" style="font-size:0;line-height:0"><div style="height:30px;border-top:4px solid #e8b636;background-color:#137053;border-radius:100% 0 19px 0"></div></td>
      </tr></table>
    </td></tr>
  </table>`;
  return {html, text, images};
}
