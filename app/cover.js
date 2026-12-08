export const themes = {
  dots: {name:'渐变网点'},
  rain: {name:'斜雨疏影'},
  rings: {name:'同心涟漪'},
  waves: {name:'满版水波'},
  linen: {name:'满版亚麻'},
  terrazzo: {name:'满版碎石'},
  relief: {name:'白瓷压纹纸'},
  silk: {name:'月白丝绸'},
};

export const faces = {
  song: {name:'经典宋体', weight:600, family:'"Songti SC", "Noto Serif CJK SC", SimSun, serif', spacing:0.055},
  sans: {name:'现代黑体', weight:600, family:'"Hiragino Sans GB", "PingFang SC", "Microsoft YaHei", sans-serif', spacing:0.035},
  brush: {name:'毛笔手书', weight:400, family:'"Ma Shan Zheng", KaiTi, serif', spacing:0.065},
};

const segmenter = globalThis.Intl?.Segmenter && new Intl.Segmenter('zh', {granularity:'grapheme'});
export const titleLimit = 120;

export function layoutCover(title, themeId, faceId, requestedSize, ctx, mode) {
  const face = faces[faceId];
  const chars = [];
  for (const part of segmenter ? segmenter.segment(title) : title) {
    chars.push(part.segment ?? part);
    if (chars.length > titleLimit) return null;
  }
  const available = mode.width - 2*mode.margin;
  const height = mode.height - 4*mode.margin;
  ctx.save();
  for (let size=requestedSize; size>=24; size-=2) {
    const font = face.weight+' '+size+'px '+face.family;
    const tracking = (size*face.spacing)+'px';
    ctx.letterSpacing = tracking;
    ctx.font = font;
    const lines = [];
    let line = '';
    for (const char of chars) {
      if (char === '\n') {lines.push(line); line=''; continue;}
      if (line && ctx.measureText(line+char).width > available) {
        lines.push(line);
        line = '';
      }
      line += char;
    }
    lines.push(line);
    const leading = Math.ceil(size*1.52);
    if (lines.length*leading > height || lines.some(s=>ctx.measureText(s).width>available)) continue;
    ctx.restore();
    return {size, tracking, kind:'cover', texture:themeId, lines, font, leading,
      x:mode.width/2, y:(mode.height-(lines.length-1)*leading)/2};
  }
  ctx.restore();
  return null;
}

// Rasterize each material once; previews and PNG exports reuse the same surface.
const materialCache = new Map();
function materialSurface(texture,width,height) {
  const key = [texture,width,height].join('-');
  if (materialCache.has(key)) return materialCache.get(key);
  const surface = document.createElement('canvas');
  surface.width = width;
  surface.height = height;
  const ctx = surface.getContext('2d');
  if (texture === 'relief') {
    ctx.fillStyle='#fafaf9';
    ctx.fillRect(0,0,width,height);
    // Offset impressions form overlapping fans. Light catches one lip
    // while the opposite edge casts a narrow shadow across the paper.
    for (let row=-1;row*84<height+84;row++) {
      for (let x=(row%2)*70-140;x<width+140;x+=140) {
        const y=row*84;
        for (const radius of [66,56,46,36]) {
          for (const [offset,color] of [[2,'#cececc'],[0,'#ffffff']]) {
            ctx.beginPath();
            ctx.arc(x+offset,y+offset,radius,Math.PI*1.13,Math.PI*1.87);
            ctx.strokeStyle=color;
            ctx.lineWidth=2.4;
            ctx.stroke();
          }
        }
      }
    }
  } else {
    const pixels=ctx.createImageData(width,height);
    for (let y=0;y<height;y++) {
      const v=y/height;
      const bend=Math.sin(v*4.9+.4)*.13+v*.63;
      for (let x=0;x<width;x++) {
        const u=x/width;
        const phase=(u+bend+.055*Math.sin(u*5+v*7))*13;
        const fold=Math.sin(phase+.45*Math.sin(phase*.53));
        const shadow=Math.pow((1-fold)/2,2.6);
        const sheen=Math.exp(-Math.pow((fold-.36)/.33,2));
        const thread=Math.sin((x*.79+y*.58)*2.15);
        const tone=Math.min(255,249-24*shadow+5*sheen+thread*.85);
        const i=(y*width+x)*4;
        pixels.data[i]=tone; pixels.data[i+1]=tone;
        pixels.data[i+2]=Math.min(255,tone+1); pixels.data[i+3]=255;
      }
    }
    ctx.putImageData(pixels,0,0);
  }
  materialCache.set(key,surface);
  return surface;
}

function drawTexture(ctx, texture, width, height) {
  if (texture === 'relief' || texture === 'silk') {
    ctx.drawImage(materialSurface(texture,width,height),0,0);
  } else if (texture === 'dots') {
    // Offset halftone rows taper from opposite corners.
    ctx.fillStyle='#bdbdbd';
    ctx.beginPath();
    for (let row=0;row*22<height;row++) {
      const y=row*22;
      for (let x=(row%2)*13;x<width;x+=26) {
        const distance=Math.min(Math.hypot(x/width,y/height),Math.hypot(1-x/width,1-y/height));
        const radius=6.8*(1-distance/.55);
        if (radius<0.85) continue;
        ctx.moveTo(x+radius,y);ctx.arc(x,y,radius,0,Math.PI*2);
      }
    }
    ctx.fill();
  } else if (texture === 'rain') {
    ctx.strokeStyle='#bcbcbc';
    ctx.lineCap='round';
    ctx.lineWidth=2.8;
    ctx.beginPath();
    for (let row=0;row*36<height;row++) {
      const y=row*36;
      for (let x=(row%2)*16;x<width;x+=32) {
        const distance=Math.min(Math.hypot((width-x)/width,y/height), Math.hypot(x/width,(height-y)/height));
        const length=32*(1-distance/.55);
        if (length<4) continue;
        ctx.moveTo(x,y);
        ctx.lineTo(x-length*.55,y+length);
      }
    }
    ctx.stroke();
  } else if (texture === 'rings') {
    // Increasing radii separate and lighten the outer ripples.
    for (const [x,y] of [[0,0],[width,height]]) {
      let radius=16;
      for (let i=0;radius<width*.48;i++) {
        const tone=Math.round(173+65*radius/(width*.48));
        ctx.strokeStyle='rgb('+tone+' '+tone+' '+tone+')';
        ctx.lineWidth=3.5-2*radius/(width*.48);
        ctx.beginPath();
        ctx.arc(x,y,radius,0,Math.PI*2);
        ctx.stroke();
        radius+=11+i*1.4;
      }
    }
  } else if (texture === 'waves') {
    for (let row=-2;row<height/28+2;row++) {
      ctx.strokeStyle=row%4===0?'#c9c9c9':'#dfdfdf';
      ctx.lineWidth=row%4===0?2.2:1.4;
      ctx.beginPath();
      for (let x=0;x<=width+8;x+=8) {
        const y=row*28+15*Math.sin(x/83+row*.17)+9*Math.sin(x/158-row*.22);
        if (x===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
      }
      ctx.stroke();
    }
  } else if (texture === 'linen') {
    for (const horizontal of [true,false]) {
      const span=horizontal?height:width, length=horizontal?width:height;
      for (let i=0;i*16<span;i++) {
        const position=i*16;
        ctx.strokeStyle=i%5===0?'#cdcdcd':'#e5e5e5';
        ctx.lineWidth=i%5===0?2.6:1.5;
        ctx.setLineDash(horizontal?[10,4]:[7,3]);
        ctx.lineDashOffset=(i%3)*4;
        ctx.beginPath();
        ctx.moveTo(horizontal?0:position,horizontal?position:0);
        ctx.lineTo(horizontal?length:position,horizontal?position:length);
        ctx.stroke();
      }
    }
  } else if (texture === 'terrazzo') {
    let seed=27183;
    const sample=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    for (let y=-32;y<height;y+=32) for (let x=-32;x<width;x+=32) {
      const cx=x+32*sample(), cy=y+32*sample(), radius=2+6*sample();
      const angle=sample()*Math.PI, sides=3+Math.floor(sample()*3);
      ctx.fillStyle=sample()>.65?'#cbcbcb':'#e0e0e0';
      ctx.beginPath();
      for (let i=0;i<sides;i++) {
        const a=angle+i*2*Math.PI/sides, r=radius*(.65+.5*sample());
        const px=cx+r*Math.cos(a), py=cy+r*Math.sin(a);
        if (i===0) ctx.moveTo(px,py); else ctx.lineTo(px,py);
      }
      ctx.closePath();ctx.fill();
    }
  }
}

export function drawCoverBackground(ctx, texture, mode) {
  ctx.save();
  ctx.fillStyle='#fff';
  ctx.fillRect(0,0,mode.width,mode.height);
  drawTexture(ctx,texture,mode.width,mode.height);
  ctx.restore();
}

export function drawCover(ctx, page, mode) {
  drawCoverBackground(ctx,page.texture,mode);
  ctx.save();
  ctx.fillStyle='#111';
  ctx.font=page.font;
  ctx.letterSpacing=page.tracking;
  ctx.textBaseline='middle';
  ctx.textAlign='center';
  page.lines.forEach((line,i)=>ctx.fillText(line,page.x,page.y+i*page.leading));
  ctx.restore();
}
