import type { TransformOffset } from '@shared/types.ts';

export type DebugViewPreset = 'game' | 'front' | 'back' | 'side' | 'midswing';

export interface DebugPanelTarget {
  hatOffset: TransformOffset;
  batOffset: TransformOffset;
  applyOffsets: () => void;
  onSelectView: (view: DebugViewPreset) => void;
  onTimeScale: (scale: number) => void;
  getDebugText: () => string;
}

export function mountDebugPanel(target: DebugPanelTarget): void {
  const panel = document.createElement('div');
  panel.style.cssText =
    'position:fixed;top:12px;right:12px;z-index:80;width:270px;background:rgba(6,10,20,0.92);' +
    'border:2px solid #00f0ff;padding:12px;font:12px/1.4 monospace;color:#e6f2ff;pointer-events:auto;';

  const makeSliders = (title: string, key: 'hatOffset' | 'batOffset') => {
    const wrap = document.createElement('div');
    wrap.innerHTML = `<div style="color:#ffd600;font-weight:bold;margin:6px 0 4px">${title}</div>`;
    const axes: Array<['position' | 'rotation' | 'scale', number, string, number, number, number]> = [
      ['position', 0, 'posX', -0.5, 0.5, 0.01],
      ['position', 1, 'posY', -0.5, 0.5, 0.01],
      ['position', 2, 'posZ', -0.5, 0.5, 0.01],
      ['rotation', 0, 'rotX', -3.14, 3.14, 0.05],
      ['rotation', 1, 'rotY', -3.14, 3.14, 0.05],
      ['rotation', 2, 'rotZ', -3.14, 3.14, 0.05],
      ['scale', 0, 'scale', 0.2, 2.5, 0.05],
    ];
    for (const [prop, idx, lbl, min, max, step] of axes) {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px';
      const val = target[key][prop][idx] ?? 0;
      row.innerHTML = `<span>${lbl}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${val}" style="width:130px"><span>${val.toFixed(2)}</span>`;
      const input = row.querySelector('input')!;
      const out = row.querySelectorAll('span')[1]!;
      input.addEventListener('input', () => {
        const v = Number(input.value);
        out.textContent = v.toFixed(2);
        if (prop === 'scale') target[key].scale = [v, v, v];
        else target[key][prop][idx] = v;
        target.applyOffsets();
      });
      wrap.appendChild(row);
    }
    return wrap;
  };

  const viewBar = document.createElement('div');
  viewBar.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;margin-bottom:8px';
  for (const v of ['game', 'front', 'back', 'side', 'midswing'] as DebugViewPreset[]) {
    const b = document.createElement('button');
    b.textContent = v.toUpperCase();
    b.style.cssText = 'background:#14223d;color:#00f0ff;border:1px solid #00f0ff;padding:2px 6px;cursor:pointer;font:11px monospace';
    b.addEventListener('click', () => target.onSelectView(v));
    viewBar.appendChild(b);
  }

  const copyBtn = document.createElement('button');
  copyBtn.textContent = 'COPY OFFSETS JSON';
  copyBtn.style.cssText = 'margin-top:8px;width:100%;background:#ffd600;color:#050811;border:none;padding:5px;font-weight:bold;cursor:pointer';
  copyBtn.addEventListener('click', () => {
    const json = JSON.stringify({ hatOffset: target.hatOffset, batOffset: target.batOffset }, null, 2);
    navigator.clipboard?.writeText(json).catch(() => {});
    copyBtn.textContent = 'COPIED!';
    window.setTimeout(() => (copyBtn.textContent = 'COPY OFFSETS JSON'), 1200);
  });

  const slowRow = document.createElement('div');
  slowRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px';
  slowRow.innerHTML = '<span>SLOWMO</span><input type="range" min="0.1" max="1" step="0.05" value="1" style="width:130px"><span>1.00x</span>';
  const slowIn = slowRow.querySelector('input')!;
  const slowOut = slowRow.querySelectorAll('span')[1]!;
  slowIn.addEventListener('input', () => {
    const v = Number(slowIn.value);
    slowOut.textContent = `${v.toFixed(2)}x`;
    target.onTimeScale(v);
  });
  const liveBox = document.createElement('div');
  liveBox.style.cssText = 'background:rgba(0,240,255,0.08);padding:4px 6px;margin-bottom:6px;white-space:pre;font-size:11px;color:#8ef6ff';
  window.setInterval(() => { liveBox.textContent = target.getDebugText(); }, 100);

  const labBtn = document.createElement('button');
  labBtn.textContent = 'OPEN VOID PARRY LAB (?lab=1)';
  labBtn.style.cssText =
    'margin-bottom:6px;width:100%;background:#00f0ff;color:#050811;border:none;padding:5px;font-weight:bold;cursor:pointer;font:11px monospace';
  labBtn.addEventListener('click', () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('debug');
    url.searchParams.set('lab', '1');
    window.location.href = url.toString();
  });

  panel.appendChild(labBtn);
  panel.appendChild(viewBar);
  panel.appendChild(slowRow);
  panel.appendChild(liveBox);
  panel.appendChild(makeSliders('HAT OFFSET (Head Bone)', 'hatOffset'));
  panel.appendChild(makeSliders('BAT OFFSET (RightHand Bone)', 'batOffset'));
  panel.appendChild(copyBtn);
  document.body.appendChild(panel);
}
