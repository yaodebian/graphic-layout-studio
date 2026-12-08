import {drawCover} from './cover';
import MarkdownIt from 'markdown-it';

const markdown = new MarkdownIt({html: false});
const segmenter = globalThis.Intl?.Segmenter && new Intl.Segmenter('zh', {granularity:'grapheme'});

function inlineRuns(text, base) {
  const runs = [];
  const style = {...base};
  const flags = {strong:'bold', em:'italic', s:'strike', link:'underline'};
  for (const token of markdown.parseInline(text, {})[0].children) {
    const [tag, action] = token.type.split('_');
    if (flags[tag] && action) {
      style[flags[tag]] = action === 'open' || base[flags[tag]];
    } else if (token.content) {
      runs.push({...style, text:token.content, code:token.type === 'code_inline'});
    }
  }
  return runs;
}

function paragraphs(text) {
  const blocks = [];
  let fence = null;
  for (let line of text.split(/\r\n?|\n/)) {
    const marker = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (marker && (!fence || (marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()))) {
      fence = fence ? null : marker[1];
      continue;
    }
    if (fence) {
      blocks.push({runs:[{text:line.replace(/\t/g,'    '),code:true}]});
      continue;
    }
    const quote = /^ {0,3}> ?/.test(line);
    if (quote) line = line.replace(/^ {0,3}> ?/, '');
    const heading = line.match(/^ {0,3}(#{1,6})\s+(.*)$/);
    if (heading) line = heading[2].replace(/\s+#+\s*$/, '');
    const rule = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line);
    const list = line.match(/^\s*([-*+]|\d+[.)])\s+(.*)$/);
    if (list) line = list[2];
    const bullet = !!list && !/\d/.test(list[1]);
    const runs = inlineRuns(line, {bold:!!heading,heading:heading?.[1].length});
    if (list && !bullet) runs.unshift({text:list[1]+' '});
    blocks.push({runs,quote,rule,bullet});
  }
  return blocks;
}

function fontFor(run, mode) {
  const size = run.heading ? mode.bodySize + Math.max(2, 12-2*run.heading) : mode.bodySize;
  return (run.italic?'italic ':'')+(run.bold?'bold ':'')+size+'px '+(run.code?'monospace':mode.family);
}

function wrap(block, ctx, mode) {
  const indent = (block.quote ? 32 : 0) + (block.bullet ? mode.bodySize : 0);
  const available = mode.width-2*mode.margin-indent;
  const lines = [];
  const newLine = () => ({runs:[],indent,quote:block.quote,rule:block.rule});
  let line = newLine(), used = 0;
  line.bullet = block.bullet;
  for (const run of block.runs) {
    const font = fontFor(run,mode);
    ctx.font = font;
    let span;
    for (const part of segmenter ? segmenter.segment(run.text) : run.text) {
      const char = part.segment ?? part;
      let text = (span?.text || '')+char;
      let width = ctx.measureText(text).width;
      if (used-(span?.width || 0)+width > available && line.runs.length) {
        lines.push(line);
        line = newLine(); used = 0; span = null;
        text = char; width = ctx.measureText(char).width;
      }
      if (!span) {
        span = {...run,font,text:'',width:0};
        line.runs.push(span);
      }
      used += width-span.width;
      Object.assign(span,{text,width});
    }
  }
  lines.push(line);
  return lines;
}

export function paginate(text, ctx, mode) {
  const pages = [];
  let page = [], blanks = 0;
  const flush = () => {if (page.length) pages.push(page); page = [];};
  for (const block of paragraphs(text)) {
    if (!block.rule && !block.bullet && !block.runs.some(run => run.text.trim())) {blanks++; continue;}
    const lines = wrap(block,ctx,mode);
    const remaining = mode.capacity-page.length;
    if (page.length && blanks >= remaining) flush();
    if (page.length) for (let i=0;i<blanks;i++) page.push({runs:[]});
    blanks = 0;
    for (const line of lines) {
      if (page.length === mode.capacity) flush();
      page.push(line);
    }
  }
  // A final whitespace-only wrapped line can follow a long paragraph.
  const visible = line => line.rule || line.bullet || line.runs.some(run => run.text.trim());
  flush();
  return pages.filter(p => p.some(visible));
}

export function draw(ctx, lines, mode) {
  if (lines.kind === 'cover') return drawCover(ctx,lines,mode);
  ctx.fillStyle='#fff';ctx.fillRect(0,0,mode.width,mode.height);
  ctx.textBaseline='middle';
  lines.forEach((line,index) => {
    const y = mode.firstBaseline+index*mode.lineHeight;
    let x = mode.margin+(line.indent || 0);
    ctx.fillStyle='#222';
    if (line.rule) {ctx.fillRect(x,y,mode.width-2*mode.margin,2);return;}
    if (line.quote) ctx.fillRect(mode.margin,y-mode.lineHeight/2,4,mode.lineHeight);
    if (line.bullet) {
      const radius = mode.bodySize / 6;
      ctx.beginPath();
      ctx.arc(x-mode.bodySize+radius, y, radius, 0, 2*Math.PI);
      ctx.fill();
    }
    for (const run of line.runs) {
      ctx.font=run.font;
      if (run.code) {
        ctx.fillStyle='#eee';ctx.fillRect(x,y-mode.bodySize*0.6,run.width,mode.bodySize*1.2);
      }
      ctx.fillStyle='#111';ctx.fillText(run.text,x,y);
      if (run.underline || run.strike) ctx.fillRect(x,y+(run.strike?0:mode.bodySize/2),run.width,2);
      x+=run.width;
    }
  });
}
