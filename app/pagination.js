const segmenter=globalThis.Intl?.Segmenter ? new Intl.Segmenter('zh',{granularity:'grapheme'}) : null;

function wrap(text,ctx,width){
  const lines=[]; let line='';
  for(const item of segmenter ? segmenter.segment(text) : text){
    const char=item.segment??item;
    if(line && ctx.measureText(line+char).width>width){lines.push(line);line='';}
    line+=char;
  }
  lines.push(line);return lines;
}
export function paginate(text,ctx,mode){
  const {font,capacity,width,margin}=mode;
  ctx.font=font;
  if(!text.trim())return [];
  const result=[];let page=[];
  for(const paragraph of text.split(/\r\n?|\n/)){
    const lines=wrap(paragraph,ctx,width-2*margin);
    if(lines.length<=capacity && page.length && page.length+lines.length>capacity){result.push(page);page=[];}
    for(const line of lines){
      if(page.length===capacity){result.push(page);page=[];}
      page.push(line);
    }
  }
  if(page.length)result.push(page);
  return result;
}
export function draw(context,lines,mode){
  const {width,height,font,firstBaseline,lineHeight,margin}=mode;
  context.fillStyle='#fff';context.fillRect(0,0,width,height);
  context.font=font;context.textBaseline='middle';context.fillStyle='#111';
  lines.forEach((line,i)=>context.fillText(line,margin,firstBaseline+i*lineHeight));
}
