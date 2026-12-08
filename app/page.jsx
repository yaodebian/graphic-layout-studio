'use client';
import {useEffect, useRef, useState} from 'react';
import {modes, defaultMode} from './modes';
import {paginate, draw} from './pagination';
import {themes, faces, drawCoverBackground, layoutCover, titleLimit} from './cover';
import {makeZip, pagePng} from './export';

export default function Studio() {
  const canvas = useRef(null);
  const [title, setTitle] = useState('');
  const [theme, setTheme] = useState('dots');
  const [titleSize, setTitleSize] = useState(88);
  const [face, setFace] = useState('song');
  const [fontState, setFontState] = useState('idle');
  const [cover, setCover] = useState(null);
  const [bodyPages, setBodyPages] = useState([]);
  const [text, setText] = useState('');
  const [modeId, setModeId] = useState(defaultMode);

  const [inspectTexture, setInspectTexture] = useState(false);
  const [current, setCurrent] = useState(0);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const mode = modes[modeId];
  const pages = cover ? [cover, ...bodyPages] : bodyPages;
  const textureOnly = !title.trim() && (inspectTexture || !bodyPages.length);
  const invalid = !!title.trim() && !cover;
  useEffect(() => {
    let active = true;
    setCover(null);
    setStatus('');
    setCurrent(0);
    const style = faces[face];
    if (title.trim()) {
      setFontState('loading');
      document.fonts.load(style.weight+' '+titleSize+'px '+style.family, title).then(() => {
        if (!active) return;
        setCover(layoutCover(title,theme,face,titleSize,canvas.current.getContext('2d',{willReadFrequently:true}),mode));
        setFontState('ready');
      }).catch(() => {if (active) setFontState('error');});
    } else setFontState('idle');
    return () => {active=false;};
  }, [title, theme, face, titleSize, mode]);
  useEffect(() => {
    const result = paginate(text, canvas.current.getContext('2d', {willReadFrequently: true}), mode);
    setBodyPages(result);

    setStatus('');
  }, [text, mode]);
  useEffect(() => {
    setCurrent(index => Math.min(index, Math.max(0,pages.length-1)));
  }, [pages.length]);
  useEffect(() => {
    const ctx = canvas.current.getContext('2d', {willReadFrequently:true});
    if (textureOnly) drawCoverBackground(ctx,theme,mode);
    else draw(ctx,pages[current] || [],mode);
  }, [pages, current, mode, theme, textureOnly]);

  async function download(coverOnly=false) {
    setSaving(true);
    try {
      const blob = coverOnly ? await pagePng(cover,mode) : await makeZip(pages, mode, n => setStatus('正在导出 '+n+' / '+pages.length));
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = coverOnly ? '封面.png' : '图文排版台-'+mode.name+'.zip';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      setStatus(coverOnly ? '已生成封面 PNG。' : '已生成 '+pages.length+' 张图片的 ZIP。');
    } catch {
      setStatus('导出失败，请重试。');
    } finally {
      setSaving(false);
    }
  }

  return <>
    <header><h1>图文排版台</h1><div className="toolbar">
      <label>排版模式<select value={modeId} onChange={e => setModeId(e.target.value)}>
        {Object.entries(modes).map(([id,m]) => <option key={id} value={id}>{m.name}</option>)}
      </select></label>
      <button id="save" disabled={saving || invalid || !pages.length} onClick={() => download()}>导出全部 PNG</button>
    </div></header>
    <main><section><label htmlFor="title">封面标题</label>
      <textarea rows={2} id="title" value={title} onChange={e=>{setTitle(e.target.value); setInspectTexture(!e.target.value.trim());}} placeholder="选填，按 Enter 换行" aria-invalid={invalid} />
      {fontState==='error' && <p role="alert">字体载入失败，请切换字体或重试。</p>}
      {invalid && fontState==='ready' && <p role="alert">标题无法完整排入一页，请减少换行或将标题缩短至 {titleLimit} 字以内。</p>}
      <div className="cover-controls"><label>封面纹理 <select id="texture" value={theme} onChange={e=>{setTheme(e.target.value); setInspectTexture(true);}}>
        {Object.entries(themes).map(([id,t])=><option key={id} value={id}>{t.name}</option>)}
      </select></label><label>标题字体 <select id="face" value={face} onChange={e=>setFace(e.target.value)}>
        {Object.entries(faces).map(([id,f])=><option key={id} value={id}>{f.name}</option>)}
      </select></label><button disabled={saving || invalid || !cover} onClick={()=>download(true)}>单独导出封面</button></div>
      <div className="title-size"><label htmlFor="title-size">标题字号</label>
        <input id="title-size" type="range" min="40" max="160" step="2" value={titleSize} onChange={e=>setTitleSize(Number(e.target.value))} />
        <span>{titleSize} px</span>
        {cover && cover.size<titleSize && <small>为完整显示，实际字号为 {cover.size} px</small>}
      </div>
      <label htmlFor="copy">正文</label>
      <textarea id="copy" value={text} onChange={e => {setText(e.target.value); setInspectTexture(false);}} placeholder="粘贴或输入文案，即可自动分页。" />
      <small>支持 Markdown 标题、强调、列表、引用和代码。换行分段，空行留白。</small>
    </section><section><div><h2>{textureOnly ? '纹理预览' : cover && current===0 ? '封面预览' : '逐页预览'}</h2><small>{mode.width} × {mode.height} px</small></div>
      <canvas id="sheet" ref={canvas} width={mode.width} height={mode.height} aria-label={textureOnly ? "当前封面纹理样张" : "当前页图片预览"} />
      {!title.trim() && bodyPages.length>0 && <button className="preview-toggle" onClick={()=>setInspectTexture(!textureOnly)}>{textureOnly ? '查看正文' : '查看纹理'}</button>}
      {textureOnly ? <p className="texture-count">纹理样张 · 可导出 {pages.length} 页</p> : <nav><button id="prev" disabled={!current} onClick={() => setCurrent(current-1)}>上一页</button>
        <output>{pages.length ? current+1 : 0} / {pages.length}</output>
        <button id="next" disabled={current+1 >= pages.length} onClick={() => setCurrent(current+1)}>下一页</button></nav>}
      <p role="status">{status}</p>
    </section></main>
  </>;
}
