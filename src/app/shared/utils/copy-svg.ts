import type {CopyDrawing} from '../../../../supabase/functions/_shared/quote-copy';
import {parseSvgPathIcon} from './svg-path-icon';

// Convert basic shapes to the same path-only representation used by hotel regimes.
function asPath(shape:Element):string|null {
  const n=(key:string)=>Number(shape.getAttribute(key) ?? 0);
  switch(shape.localName){
    case 'circle':
    case 'ellipse': {
      const x=n('cx'), y=n('cy');
      const rx=shape.localName==='circle'?n('r'):n('rx');
      const ry=shape.localName==='circle'?rx:n('ry');
      if(!(rx>0 && ry>0)) return null;
      return `M${x-rx} ${y}a${rx} ${ry} 0 1 0 ${2*rx} 0a${rx} ${ry} 0 1 0 ${-2*rx} 0Z`;
    }
    case 'line': return `M${n('x1')} ${n('y1')}L${n('x2')} ${n('y2')}`;
    case 'polygon':
    case 'polyline': {
      const points=shape.getAttribute('points')?.trim().split(/[\s,]+/).map(Number);
      if(!points || points.length<4 || points.length%2 || !points.every(Number.isFinite)) return null;
      return `M${points.join(' ')}${shape.localName==='polygon'?'Z':''}`;
    }
    case 'rect': {
      const x=n('x'), y=n('y'), w=n('width'), h=n('height');
      if(!(w>0 && h>0)) return null;
      const rx=Math.min(w/2,n(shape.hasAttribute('rx')?'rx':'ry'));
      const ry=Math.min(h/2,n(shape.hasAttribute('ry')?'ry':'rx'));
      if(rx<0 || ry<0) return null;
      if(!rx || !ry) return `M${x} ${y}h${w}v${h}h${-w}Z`;
      const arc=`A${rx} ${ry} 0 0 1 `;
      return `M${x+rx} ${y}H${x+w-rx}${arc}${x+w} ${y+ry}V${y+h-ry}${arc}${x+w-rx} ${y+h}H${x+rx}${arc}${x} ${y+h-ry}V${y+ry}${arc}${x+rx} ${y}Z`;
    }
    default:return null;
  }
}

export function importCopySvg(input:string) {
  const source=input.trim().replace(/^<\?xml\s[^?]*\?>\s*/,'');
  if(source.length>20000 || /<!|<\?/.test(source)) return null;
  const root=new DOMParser().parseFromString(source,'image/svg+xml').documentElement;
  if(root.tagName!=='svg' || root.childElementCount>32 || root.textContent?.trim()) return null;
  const ns='http://www.w3.org/2000/svg';
  if(root.namespaceURI && root.namespaceURI!==ns) return null;
  if(!root.namespaceURI) root.setAttribute('xmlns',ns);
  for(const element of [root,...Array.from(root.children)]){
    for(const key of ['class','aria-hidden','role','focusable','data-icon']) element.removeAttribute(key);
    if(element===root || element.tagName==='path') continue;
    if(element.children.length || element.namespaceURI!==root.namespaceURI || element.prefix) return null;
    const d=asPath(element);
    if(!d) return null;
    const path=root.ownerDocument.createElementNS(ns,'path');
    for(const attr of Array.from(element.attributes)){
      if(/^(cx|cy|r|rx|ry|x|y|x1|x2|y1|y2|points|width|height)$/.test(attr.name)) continue;
      if(!/^(fill|fill-rule|stroke|stroke-width|stroke-linecap|stroke-linejoin)$/.test(attr.name)) return null;
      path.setAttribute(attr.name,attr.value);
    }
    path.setAttribute('d',d);
    element.replaceWith(path);
  }
  return parseSvgPathIcon(root.outerHTML,true);
}

export function drawingMarkup(drawing:CopyDrawing):string {
  const paths=drawing.paths.map(path=>{
    const attrs={'d':path.d,fill:path.fill,stroke:path.stroke,'fill-rule':path.fillRule,
      'stroke-width':path.strokeWidth,'stroke-linecap':path.lineCap,'stroke-linejoin':path.lineJoin};
    return '<path '+Object.entries(attrs).filter(([,value])=>value!==null)
      .map(([name,value])=>`${name}="${value}"`).join(' ')+'/>';
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${drawing.viewBox}">\n${paths.join('\n')}\n</svg>`;
}
