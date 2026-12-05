'use client';
import {useEffect, useRef, useState} from 'react';
import {modes, defaultMode} from './modes';
import {paginate, draw} from './pagination';
import {makeZip} from './export';

export default function Studio() {
  const canvas = useRef(null);
  const [text, setText] = useState('');
  const [modeId, setModeId] = useState(defaultMode);
  const [pages, setPages] = useState([]);
  const [current, setCurrent] = useState(0);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const mode = modes[modeId];
  useEffect(() => {
    const result = paginate(text, canvas.current.getContext('2d', {willReadFrequently: true}), mode);
    setPages(result);
    setCurrent(index => Math.min(index, Math.max(0, result.length - 1)));
    setStatus('');
  }, [text, mode]);
  useEffect(() => {
    draw(canvas.current.getContext('2d', {willReadFrequently: true}), pages[current] || [], mode);
  }, [pages, current, mode]);

  async function download() {
    setSaving(true);
    try {
      const zip = await makeZip(pages, mode, n => setStatus('正在导出 '+n+' / '+pages.length));
      const url = URL.createObjectURL(zip);
      const link = document.createElement('a');
      link.href = url;
      link.download = '图文排版台-'+mode.name+'.zip';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      setStatus('已生成 '+pages.length+' 张图片的 ZIP。');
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
      <button id="save" disabled={saving || !pages.length} onClick={download}>导出全部 PNG</button>
    </div></header>
    <main><section><label htmlFor="copy">文案</label>
      <textarea id="copy" value={text} onChange={e => setText(e.target.value)} placeholder="粘贴或输入文案，即可自动分页。" />
      <small>支持 Markdown 标题、强调、列表、引用和代码。换行分段，空行留白。</small>
    </section><section><div><h2>逐页预览</h2><small>{mode.width} × {mode.height} px</small></div>
      <canvas id="sheet" ref={canvas} width={mode.width} height={mode.height} aria-label="当前页图片预览" />
      <nav><button id="prev" disabled={!current} onClick={() => setCurrent(current-1)}>上一页</button>
        <output>{pages.length ? current+1 : 0} / {pages.length}</output>
        <button id="next" disabled={current+1 >= pages.length} onClick={() => setCurrent(current+1)}>下一页</button></nav>
      <p role="status">{status}</p>
    </section></main>
  </>;
}
