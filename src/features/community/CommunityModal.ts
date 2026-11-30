import { BgApiError, bgClient } from '@shared/api/bgClient.ts';
import type { CommentItem, LeaderboardEntry } from '@shared/api/types.ts';
import type { MapId } from '@shared/types.ts';
import type { BackendSync } from './BackendSync.ts';

const STYLE_ID = 'vp-community-styles';

const MAP_LABELS: Array<{ id: MapId; label: string }> = [
  { id: 'void', label: 'Deep Void' },
  { id: 'rooftop', label: 'Neon Rooftop' },
  { id: 'desert', label: 'Red Canyon' },
  { id: 'overpass', label: 'Storm Overpass' },
  { id: 'arctic', label: 'Arctic Outpost' },
];

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatAgo(ts: number): string {
  const diff = Math.round((ts - Date.now()) / 1000);
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  const abs = Math.abs(diff);
  if (abs < 60) return rtf.format(diff, 'second');
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
  return rtf.format(Math.round(diff / 86400), 'day');
}

function injectStyles(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .vp-comm-backdrop { position: fixed; inset: 0; z-index: 95; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(4, 7, 15, 0.86); backdrop-filter: blur(5px); }
    .vp-comm-card { width: min(740px, 100%); max-height: min(88dvh, 760px); display: flex; flex-direction: column; gap: 12px; background: linear-gradient(135deg, rgba(14, 21, 40, 0.98), rgba(8, 12, 24, 0.98)); border: 3px solid var(--ink); box-shadow: 7px 7px 0 var(--ink), inset 0 0 0 2px rgba(0, 240, 255, 0.35); padding: 18px; color: var(--white); font-family: var(--font-body); overflow: hidden; }
    .vp-comm-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
    .vp-comm-title { font-family: var(--font-display); font-style: italic; font-size: 1.5rem; letter-spacing: 0.06em; color: var(--cyan); }
    .vp-comm-handle { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 8px 10px; background: rgba(0, 240, 255, 0.08); border: 2px solid rgba(0, 240, 255, 0.28); }
    .vp-comm-input, .vp-comm-textarea { user-select: text; -webkit-user-select: text; background: #070b17; color: var(--white); border: 2px solid rgba(0, 240, 255, 0.35); padding: 8px 10px; font-family: system-ui, sans-serif; font-size: 14px; }
    .vp-comm-input { flex: 1; min-width: 150px; min-height: 38px; }
    .vp-comm-textarea { width: 100%; min-height: 76px; resize: vertical; line-height: 1.4; }
    .vp-comm-tabs { display: flex; gap: 8px; flex-wrap: wrap; }
    .vp-comm-tab { min-height: 40px; padding: 6px 16px; border: 2px solid var(--ink); background: #1a243d; color: #b9c8e8; font-family: var(--font-display); font-style: italic; font-size: 1rem; letter-spacing: 0.05em; cursor: pointer; box-shadow: 3px 3px 0 var(--ink); }
    .vp-comm-tab[aria-selected="true"] { background: var(--cyan); color: var(--ink); }
    .vp-comm-scroll { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; padding-right: 4px; overscroll-behavior: contain; touch-action: pan-y; }
    .vp-comm-pills { display: flex; gap: 6px; flex-wrap: wrap; }
    .vp-comm-pill { min-height: 34px; padding: 4px 12px; border: 2px solid var(--ink); background: #151e34; color: #b9c8e8; font-family: var(--font-body); font-size: 0.9rem; font-weight: 700; cursor: pointer; }
    .vp-comm-pill[aria-selected="true"] { background: var(--yellow); color: var(--ink); }
    .vp-comm-table { width: 100%; border-collapse: collapse; font-family: system-ui, sans-serif; font-size: 13px; }
    .vp-comm-table th { text-align: left; padding: 8px 10px; color: #9eb3d6; border-bottom: 2px solid rgba(0, 240, 255, 0.28); font-size: 11px; text-transform: uppercase; }
    .vp-comm-table td { padding: 8px 10px; border-bottom: 1px solid rgba(255, 255, 255, 0.1); font-variant-numeric: tabular-nums; }
    .vp-comm-me { background: rgba(0, 240, 255, 0.14); }
    .vp-comm-anchor { padding: 8px 12px; border: 2px solid var(--cyan); background: rgba(0, 240, 255, 0.12); display: flex; justify-content: space-between; font-family: system-ui, sans-serif; font-size: 13px; font-variant-numeric: tabular-nums; }
    .vp-comm-btn { min-height: 36px; padding: 6px 14px; border: 2px solid var(--ink); background: #1a243d; color: var(--white); font-family: var(--font-display); font-style: italic; font-size: 0.95rem; letter-spacing: 0.04em; cursor: pointer; box-shadow: 3px 3px 0 var(--ink); }
    .vp-comm-btn.primary { background: var(--yellow); color: var(--ink); }
    .vp-comm-btn.ghost { background: transparent; border: 1px solid rgba(255, 255, 255, 0.25); box-shadow: none; font-family: system-ui, sans-serif; font-style: normal; font-size: 12px; font-weight: 600; min-height: 30px; padding: 3px 8px; }
    .vp-comm-item { padding: 10px 12px; border: 2px solid rgba(0, 240, 255, 0.22); background: rgba(7, 11, 23, 0.9); display: flex; flex-direction: column; gap: 6px; font-family: system-ui, sans-serif; }
    .vp-comm-item-head { display: flex; justify-content: space-between; gap: 8px; font-size: 12px; color: #9eb3d6; }
    .vp-comm-item-body { font-size: 14px; line-height: 1.45; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; -webkit-user-select: text; }
    .vp-comm-replies { margin-left: 14px; padding-left: 10px; border-left: 2px solid rgba(0, 240, 255, 0.35); display: flex; flex-direction: column; gap: 8px; }
    .vp-comm-status { font-family: system-ui, sans-serif; font-size: 12px; color: var(--yellow); min-height: 16px; }
    .vp-comm-empty { padding: 20px; text-align: center; color: #9eb3d6; font-family: system-ui, sans-serif; font-size: 13px; border: 2px dashed rgba(0, 240, 255, 0.25); }
  `;
  document.head.appendChild(style);
}

/** Comic-styled Leaderboard, Comments & Handle modal for Void Parry. */
export class CommunityModal {
  private readonly backend: BackendSync;
  private overlay: HTMLElement | null = null;
  private activeTab: 'leaderboard' | 'comments' = 'leaderboard';
  private activeMapId: MapId = 'void';
  private replyToId: string | null = null;
  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && this.overlay) {
      e.stopPropagation();
      this.close();
    }
  };

  constructor(backend: BackendSync) {
    this.backend = backend;
    injectStyles();
  }

  public isOpen(): boolean {
    return this.overlay !== null;
  }

  public open(mapId: MapId, tab: 'leaderboard' | 'comments' = 'leaderboard'): void {
    this.activeMapId = mapId;
    this.activeTab = tab;
    this.close();

    const wrap = document.createElement('div');
    wrap.className = 'vp-comm-backdrop';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-label', 'Void Parry leaderboard and comments');
    wrap.innerHTML = `
      <div class="vp-comm-card">
        <div class="vp-comm-head">
          <div class="vp-comm-title">VOID PARRY · COMMUNITY</div>
          <button type="button" class="vp-comm-btn" data-comm-close>CLOSE [ESC]</button>
        </div>

        <form class="vp-comm-handle" data-handle-form>
          <span style="font-size:0.9rem;font-weight:700;color:#9eb3d6;">HANDLE:</span>
          <input class="vp-comm-input" type="text" maxlength="24" minlength="3" placeholder="VoidParrier#4821…" data-handle-input required />
          <button type="submit" class="vp-comm-btn primary">SAVE</button>
          <span class="vp-comm-status" data-handle-status></span>
        </form>

        <div class="vp-comm-tabs" role="tablist">
          <button type="button" role="tab" class="vp-comm-tab" data-tab="leaderboard" aria-selected="${this.activeTab === 'leaderboard'}">LEADERBOARD</button>
          <button type="button" role="tab" class="vp-comm-tab" data-tab="comments" aria-selected="${this.activeTab === 'comments'}">COMMENTS</button>
        </div>

        <div class="vp-comm-scroll" data-comm-body></div>
      </div>
    `;

    wrap.addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement).matches('input, textarea')) {
        e.stopPropagation();
      }
    });
    wrap.querySelector('[data-comm-close]')?.addEventListener('click', () => this.close());
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) this.close();
    });

    for (const btn of wrap.querySelectorAll<HTMLButtonElement>('[data-tab]')) {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.tab === 'comments' ? 'comments' : 'leaderboard';
        for (const t of wrap.querySelectorAll<HTMLButtonElement>('[data-tab]')) {
          t.setAttribute('aria-selected', String(t.dataset.tab === this.activeTab));
        }
        void this.renderActiveTab();
      });
    }

    const handleForm = wrap.querySelector<HTMLFormElement>('[data-handle-form]');
    const handleInput = wrap.querySelector<HTMLInputElement>('[data-handle-input]');
    const handleStatus = wrap.querySelector<HTMLElement>('[data-handle-status]');
    handleForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!handleInput || !handleStatus) return;
      const val = handleInput.value.trim();
      if (val.length < 3) {
        handleStatus.textContent = 'Min 3 chars';
        return;
      }
      handleStatus.textContent = 'Saving…';
      try {
        await this.backend.ensureSession();
        const res = await bgClient.updateHandle(val);
        this.backend.setLocalHandle(res.handle);
        handleStatus.textContent = `Saved: ${res.handle}`;
      } catch (err) {
        handleStatus.textContent = err instanceof BgApiError ? err.message : 'Save failed';
      }
    });

    this.overlay = wrap;
    document.body.appendChild(wrap);
    window.addEventListener('keydown', this.onKeyDown, true);

    void this.backend.ensureSession().then((player) => {
      if (player && handleInput && this.overlay === wrap) {
        handleInput.value = player.handle;
      }
      void this.renderActiveTab();
    });
  }

  public close(): void {
    if (!this.overlay) return;
    window.removeEventListener('keydown', this.onKeyDown, true);
    this.overlay.remove();
    this.overlay = null;
  }

  private async renderActiveTab(): Promise<void> {
    const body = this.overlay?.querySelector<HTMLElement>('[data-comm-body]');
    if (!body) return;
    if (this.activeTab === 'leaderboard') {
      await this.renderLeaderboard(body);
    } else {
      await this.renderComments(body);
    }
  }

  private async renderLeaderboard(container: HTMLElement): Promise<void> {
    container.innerHTML = `
      <div class="vp-comm-pills" role="tablist" data-lb-pills>
        ${MAP_LABELS.map(
          (m) =>
            `<button type="button" class="vp-comm-pill" role="tab" data-map="${m.id}" aria-selected="${m.id === this.activeMapId}">${m.label}</button>`,
        ).join('')}
      </div>
      <div data-lb-area><div class="vp-comm-empty">Loading leaderboard…</div></div>
    `;

    container.querySelector('[data-lb-pills]')?.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-map]');
      if (!btn?.dataset.map) return;
      this.activeMapId = btn.dataset.map as MapId;
      void this.renderLeaderboard(container);
    });

    const area = container.querySelector<HTMLElement>('[data-lb-area]');
    if (!area) return;

    try {
      const data = await bgClient.getLeaderboard('void_parry', `map:${this.activeMapId}:score`, 20);
      if (data.entries.length === 0) {
        area.innerHTML = '<div class="vp-comm-empty">No scores recorded for this arena yet.</div>';
        return;
      }

      const myId = this.backend.getPlayer()?.id;
      const rows = data.entries
        .map((row: LeaderboardEntry) => {
          const isMe = myId === row.playerId;
          const streak =
            typeof row.extra?.bestStreak === 'number' ? `${row.extra.bestStreak} streak` : '';
          return `<tr class="${isMe ? 'vp-comm-me' : ''}"><td>#${row.rank}</td><td>${escapeHtml(row.handle)}${isMe ? ' (YOU)' : ''}</td><td style="color:#9eb3d6">${escapeHtml(streak)}</td><td style="text-align:right;color:var(--yellow);font-weight:700">${new Intl.NumberFormat().format(row.scoreValue)}</td></tr>`;
        })
        .join('');

      const inList = data.me && data.entries.some((e) => e.playerId === data.me?.playerId);
      const anchor =
        data.me && !inList
          ? `<div class="vp-comm-anchor"><span>YOUR RANK: #${data.me.rank} · ${escapeHtml(data.me.handle)}</span><strong>${new Intl.NumberFormat().format(data.me.scoreValue)}</strong></div>`
          : '';

      area.innerHTML = `
        <table class="vp-comm-table">
          <thead><tr><th>#</th><th>PLAYER</th><th>STREAK</th><th style="text-align:right">SCORE</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        ${anchor}
      `;
    } catch {
      area.innerHTML = '<div class="vp-comm-empty">Leaderboard unavailable right now.</div>';
    }
  }

  private async renderComments(container: HTMLElement): Promise<void> {
    container.innerHTML = `
      <form data-c-form style="display:flex;flex-direction:column;gap:8px;">
        <textarea class="vp-comm-textarea" maxlength="500" minlength="2" placeholder="Share parry tips, high streaks, or arena feedback…" data-c-input required></textarea>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <span class="vp-comm-status" data-c-status></span>
          <button type="submit" class="vp-comm-btn primary" data-c-submit>POST COMMENT</button>
        </div>
      </form>
      <div data-c-list><div class="vp-comm-empty">Loading comments…</div></div>
    `;

    const form = container.querySelector<HTMLFormElement>('[data-c-form]');
    const input = container.querySelector<HTMLTextAreaElement>('[data-c-input]');
    const status = container.querySelector<HTMLElement>('[data-c-status]');
    const submitBtn = container.querySelector<HTMLButtonElement>('[data-c-submit]');
    const listEl = container.querySelector<HTMLElement>('[data-c-list]');
    if (!form || !input || !status || !submitBtn || !listEl) return;

    const load = async () => {
      try {
        const res = await bgClient.getComments('game', 'void-parry', null, 20);
        if (res.items.length === 0) {
          listEl.innerHTML = '<div class="vp-comm-empty">No comments yet. Be the first to post!</div>';
          return;
        }
        const myId = this.backend.getPlayer()?.id;
        const renderItem = (c: CommentItem, isReply = false): string => {
          const isMe = myId === c.playerId;
          const replies = !isReply
            ? `<div class="vp-comm-replies">${c.replies.map((r) => renderItem(r, true)).join('')}</div>`
            : '';
          const replyBox =
            !isReply && this.replyToId === c.id
              ? `<form data-r-form="${escapeHtml(c.id)}" style="display:flex;gap:6px;margin-top:4px;"><input class="vp-comm-input" maxlength="500" minlength="2" placeholder="Write a reply…" required /><button type="submit" class="vp-comm-btn primary">SEND</button></form>`
              : '';
          return `
            <div class="vp-comm-item">
              <div class="vp-comm-item-head">
                <strong style="color:var(--white)">${escapeHtml(c.authorHandle)}${isMe ? ' (YOU)' : ''}</strong>
                <span>${escapeHtml(formatAgo(c.createdAt))}</span>
              </div>
              <div class="vp-comm-item-body">${escapeHtml(c.body)}</div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="vp-comm-btn ghost" data-vote="${escapeHtml(c.id)}">${c.likedByMe ? '♥' : '♡'} ${c.likesCount}</button>
                ${!isReply ? `<button type="button" class="vp-comm-btn ghost" data-reply="${escapeHtml(c.id)}">Reply</button>` : ''}
                ${isMe ? `<button type="button" class="vp-comm-btn ghost" data-del="${escapeHtml(c.id)}">Delete</button>` : `<button type="button" class="vp-comm-btn ghost" data-rep="${escapeHtml(c.id)}">Report</button>`}
              </div>
              ${replyBox}
              ${replies}
            </div>
          `;
        };
        listEl.innerHTML = `<div style="display:flex;flex-direction:column;gap:8px;">${res.items.map((c) => renderItem(c)).join('')}</div>`;
      } catch {
        listEl.innerHTML = '<div class="vp-comm-empty">Comments unavailable right now.</div>';
      }
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const body = input.value.trim();
      if (body.length < 2) return;
      submitBtn.disabled = true;
      submitBtn.textContent = 'POSTING…';
      status.textContent = '';
      try {
        await this.backend.ensureSession();
        await bgClient.postComment({ targetType: 'game', targetId: 'void-parry', body });
        input.value = '';
        status.textContent = 'Posted!';
        await load();
      } catch (err) {
        status.textContent = err instanceof BgApiError ? err.message : 'Failed to post';
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'POST COMMENT';
      }
    });

    listEl.addEventListener('click', async (e) => {
      const el = e.target as HTMLElement;
      const voteBtn = el.closest<HTMLButtonElement>('[data-vote]');
      if (voteBtn?.dataset.vote) {
        await bgClient.voteComment(voteBtn.dataset.vote).catch(() => {});
        await load();
        return;
      }
      const replyBtn = el.closest<HTMLButtonElement>('[data-reply]');
      if (replyBtn?.dataset.reply) {
        this.replyToId = this.replyToId === replyBtn.dataset.reply ? null : replyBtn.dataset.reply;
        await load();
        return;
      }
      const delBtn = el.closest<HTMLButtonElement>('[data-del]');
      if (delBtn?.dataset.del) {
        await bgClient.deleteComment(delBtn.dataset.del).catch(() => {});
        await load();
        return;
      }
      const repBtn = el.closest<HTMLButtonElement>('[data-rep]');
      if (repBtn?.dataset.rep) {
        await bgClient.reportComment(repBtn.dataset.rep, 'flagged').catch(() => {});
        repBtn.textContent = 'Reported';
        repBtn.disabled = true;
      }
    });

    listEl.addEventListener('submit', async (e) => {
      const rf = (e.target as HTMLElement).closest<HTMLFormElement>('[data-r-form]');
      if (!rf?.dataset.rForm) return;
      e.preventDefault();
      const ri = rf.querySelector('input');
      const body = ri?.value.trim() ?? '';
      if (body.length < 2) return;
      try {
        await bgClient.postComment({
          targetType: 'game',
          targetId: 'void-parry',
          parentId: rf.dataset.rForm,
          body,
        });
        this.replyToId = null;
        await load();
      } catch (err) {
        status.textContent = err instanceof BgApiError ? err.message : 'Reply failed';
      }
    });

    await load();
  }
}
