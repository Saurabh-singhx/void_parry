import { BgApiError, bgClient } from '@shared/api/bgClient.ts';
import type { CommentItem, LeaderboardEntry } from '@shared/api/types.ts';
import type { MapId } from '@shared/types.ts';
import { renderProfileAvatar } from './avatars.ts';
import type { BackendSync } from './BackendSync.ts';

const STYLE_ID = 'vp-community-styles';
const LB_PAGE_SIZE = 10;
const COMMENTS_PAGE_SIZE = 15;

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
    .vp-avatar-badge { display: inline-flex; align-items: center; justify-content: center; border-radius: 999px; border: 2px solid var(--cyan); flex-shrink: 0; overflow: hidden; box-shadow: inset 0 0 6px rgba(0, 0, 0, 0.45); }
    .vp-player-inline { display: inline-flex; align-items: center; gap: 8px; min-width: 0; }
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
    .vp-comm-table td { padding: 8px 10px; border-bottom: 1px solid rgba(255, 255, 255, 0.1); font-variant-numeric: tabular-nums; vertical-align: middle; }
    .vp-comm-me { background: rgba(0, 240, 255, 0.14); }
    .vp-comm-anchor { padding: 8px 12px; border: 2px solid var(--cyan); background: rgba(0, 240, 255, 0.12); display: flex; justify-content: space-between; align-items: center; gap: 8px; font-family: system-ui, sans-serif; font-size: 13px; font-variant-numeric: tabular-nums; margin-top: 8px; }
    .vp-comm-pagination { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 10px; flex-wrap: wrap; font-family: system-ui, sans-serif; }
    .vp-comm-page-info { font-size: 12px; color: #9eb3d6; font-variant-numeric: tabular-nums; }
    .vp-comm-btn { min-height: 36px; padding: 6px 14px; border: 2px solid var(--ink); background: #1a243d; color: var(--white); font-family: var(--font-display); font-style: italic; font-size: 0.95rem; letter-spacing: 0.04em; cursor: pointer; box-shadow: 3px 3px 0 var(--ink); }
    .vp-comm-btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .vp-comm-btn.primary { background: var(--yellow); color: var(--ink); }
    .vp-comm-btn.ghost { background: transparent; border: 1px solid rgba(255, 255, 255, 0.25); box-shadow: none; font-family: system-ui, sans-serif; font-style: normal; font-size: 12px; font-weight: 600; min-height: 30px; padding: 3px 10px; }
    .vp-comm-status { font-family: system-ui, sans-serif; font-size: 12px; color: var(--yellow); min-height: 16px; }
    .vp-comm-empty { padding: 20px; text-align: center; color: #9eb3d6; font-family: system-ui, sans-serif; font-size: 13px; border: 2px dashed rgba(0, 240, 255, 0.25); }

    /* Reddit-style thread tree */
    .vp-reddit-tree { display: flex; flex-direction: column; gap: 10px; font-family: system-ui, sans-serif; }
    .vp-reddit-node { position: relative; border: 2px solid rgba(0, 240, 255, 0.22); background: rgba(7, 11, 23, 0.9); padding: 10px 12px; }
    .vp-reddit-node.is-reply { padding: 8px 0 2px; background: transparent; border: none; }
    .vp-reddit-row { display: grid; grid-template-columns: 24px 1fr; gap: 8px; }
    .vp-reddit-gutter { display: flex; flex-direction: column; align-items: center; gap: 4px; }
    .vp-reddit-rail-btn { flex: 1; width: 18px; min-height: 16px; padding: 0; border: none; background: transparent; display: flex; justify-content: center; cursor: pointer; }
    .vp-reddit-rail-line { width: 2px; height: 100%; border-radius: 999px; background: rgba(0, 240, 255, 0.26); transition: background 0.14s ease; }
    .vp-reddit-rail-btn:hover .vp-reddit-rail-line { background: var(--cyan); }
    .vp-reddit-main { min-width: 0; }
    .vp-reddit-head { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 12px; color: #9eb3d6; }
    .vp-reddit-author { font-size: 13px; font-weight: 700; color: var(--white); }
    .vp-reddit-author.is-me { color: var(--yellow); }
    .vp-reddit-body { margin-top: 5px; font-size: 14px; line-height: 1.48; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; -webkit-user-select: text; color: var(--white); }
    .vp-reddit-actions { margin-top: 7px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .vp-reddit-pill-btn { display: inline-flex; align-items: center; gap: 4px; min-height: 28px; padding: 2px 10px; border-radius: 999px; border: 1px solid rgba(0, 240, 255, 0.28); background: rgba(15, 23, 42, 0.85); color: #9eb3d6; font-family: system-ui, sans-serif; font-size: 12px; font-weight: 700; cursor: pointer; }
    .vp-reddit-pill-btn:hover:not(:disabled) { border-color: var(--cyan); color: var(--white); }
    .vp-reddit-pill-btn.active { border-color: var(--yellow); background: rgba(255, 230, 0, 0.16); color: var(--yellow); }
    .vp-reddit-pill-btn.danger:hover:not(:disabled) { border-color: #fb7185; color: #fda4af; }
    .vp-reddit-children { margin-top: 6px; display: flex; flex-direction: column; gap: 6px; }
    .vp-reddit-collapsed-bar { display: flex; align-items: center; gap: 8px; padding: 6px 10px; background: rgba(0, 240, 255, 0.08); font-size: 12px; color: #9eb3d6; }
    .vp-reddit-expand-btn { display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; border: 1px solid var(--cyan); background: rgba(0, 240, 255, 0.14); color: var(--cyan); font-weight: 800; font-size: 12px; cursor: pointer; }
    .vp-reddit-reply-form { margin-top: 8px; display: flex; gap: 6px; flex-wrap: wrap; }
  `;
  document.head.appendChild(style);
}

/** Comic-styled Leaderboard, Comments & Handle modal for Void Parry. */
export class CommunityModal {
  private readonly backend: BackendSync;
  private overlay: HTMLElement | null = null;
  private activeTab: 'leaderboard' | 'comments' = 'leaderboard';
  private activeMapId: MapId = 'void';
  private lbOffset = 0;
  private commentsItems: CommentItem[] = [];
  private commentsCursor: number | null = null;
  private commentsLoadingMore = false;
  private replyTarget: { rootId: string; mentionHandle?: string } | null = null;
  private readonly collapsedIds = new Set<string>();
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
    this.lbOffset = 0;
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
          <span data-handle-avatar>${renderProfileAvatar('guest', 26)}</span>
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
    const handleAvatar = wrap.querySelector<HTMLElement>('[data-handle-avatar]');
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
        const player = await this.backend.ensureSession();
        const res = await bgClient.updateHandle(val);
        this.backend.setLocalHandle(res.handle);
        if (handleAvatar) {
          handleAvatar.innerHTML = renderProfileAvatar(player?.id ?? res.handle, 26);
        }
        handleStatus.textContent = `Saved: ${res.handle}`;
      } catch (err) {
        handleStatus.textContent = err instanceof BgApiError ? err.message : 'Save failed';
      }
    });

    this.overlay = wrap;
    document.body.appendChild(wrap);
    window.addEventListener('keydown', this.onKeyDown, true);

    void this.backend.ensureSession().then((player) => {
      if (player && this.overlay === wrap) {
        if (handleInput) handleInput.value = player.handle;
        if (handleAvatar) handleAvatar.innerHTML = renderProfileAvatar(player.id || player.handle, 26);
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
      this.lbOffset = 0;
      void this.renderLeaderboard(container);
    });

    const area = container.querySelector<HTMLElement>('[data-lb-area]');
    if (!area) return;

    await this.loadLeaderboardPage(area);
  }

  private async loadLeaderboardPage(area: HTMLElement): Promise<void> {
    area.innerHTML = '<div class="vp-comm-empty">Loading leaderboard…</div>';
    try {
      const data = await bgClient.getLeaderboard(
        'void_parry',
        `map:${this.activeMapId}:score`,
        LB_PAGE_SIZE,
        this.lbOffset,
      );
      if (data.entries.length === 0 && this.lbOffset === 0) {
        area.innerHTML = '<div class="vp-comm-empty">No scores recorded for this arena yet.</div>';
        return;
      }
      if (data.entries.length === 0 && this.lbOffset > 0) {
        this.lbOffset = Math.max(0, this.lbOffset - LB_PAGE_SIZE);
        await this.loadLeaderboardPage(area);
        return;
      }

      const myId = this.backend.getPlayer()?.id;
      const rows = data.entries
        .map((row: LeaderboardEntry) => {
          const isMe = myId === row.playerId;
          const streak =
            typeof row.extra?.bestStreak === 'number' ? `${row.extra.bestStreak} streak` : '';
          const avatar = renderProfileAvatar(row.playerId || row.handle, 24);
          return `<tr class="${isMe ? 'vp-comm-me' : ''}"><td>#${row.rank}</td><td><div class="vp-player-inline">${avatar}<span>${escapeHtml(row.handle)}${isMe ? ' (YOU)' : ''}</span></div></td><td style="color:#9eb3d6">${escapeHtml(streak)}</td><td style="text-align:right;color:var(--yellow);font-weight:700">${new Intl.NumberFormat().format(row.scoreValue)}</td></tr>`;
        })
        .join('');

      const inList = data.me && data.entries.some((e) => e.playerId === data.me?.playerId);
      const anchor =
        data.me && !inList
          ? `<div class="vp-comm-anchor"><span class="vp-player-inline">${renderProfileAvatar(data.me.playerId || data.me.handle, 22)}<span>YOUR RANK: #${data.me.rank} · ${escapeHtml(data.me.handle)}</span></span><strong>${new Intl.NumberFormat().format(data.me.scoreValue)}</strong></div>`
          : '';

      const pageIndex = Math.floor(data.offset / LB_PAGE_SIZE) + 1;
      const totalPages = Math.max(1, Math.ceil(data.total / LB_PAGE_SIZE));
      const pagination =
        data.total > LB_PAGE_SIZE || data.offset > 0
          ? `<div class="vp-comm-pagination">
              <button type="button" class="vp-comm-btn ghost" data-lb-prev ${data.offset <= 0 ? 'disabled' : ''}>← PREV</button>
              <span class="vp-comm-page-info">PAGE ${pageIndex} / ${totalPages} (${data.total} PLAYERS)</span>
              <button type="button" class="vp-comm-btn ghost" data-lb-next ${!data.hasMore ? 'disabled' : ''}>NEXT →</button>
            </div>`
          : '';

      area.innerHTML = `
        <table class="vp-comm-table">
          <thead><tr><th>#</th><th>PLAYER</th><th>STREAK</th><th style="text-align:right">SCORE</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        ${anchor}
        ${pagination}
      `;

      area.querySelector('[data-lb-prev]')?.addEventListener('click', () => {
        this.lbOffset = Math.max(0, this.lbOffset - LB_PAGE_SIZE);
        void this.loadLeaderboardPage(area);
      });
      area.querySelector('[data-lb-next]')?.addEventListener('click', () => {
        if (data.hasMore) {
          this.lbOffset += LB_PAGE_SIZE;
          void this.loadLeaderboardPage(area);
        }
      });
    } catch {
      area.innerHTML = '<div class="vp-comm-empty">Leaderboard unavailable right now.</div>';
    }
  }

  private async renderComments(container: HTMLElement): Promise<void> {
    this.commentsItems = [];
    this.commentsCursor = null;
    this.replyTarget = null;

    container.innerHTML = `
      <form data-c-form style="display:flex;flex-direction:column;gap:8px;">
        <textarea class="vp-comm-textarea" maxlength="500" minlength="2" placeholder="Share Void Parry tips, high streaks, or arena feedback…" data-c-input required></textarea>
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

    const renderList = (): void => {
      if (this.commentsItems.length === 0) {
        listEl.innerHTML = '<div class="vp-comm-empty">No comments for Void Parry yet. Drop the first parry tip!</div>';
        return;
      }

      const myId = this.backend.getPlayer()?.id;

      const renderNode = (c: CommentItem, depth: number, rootId: string): string => {
        const isMe = Boolean(myId && myId === c.playerId);
        const isCollapsed = this.collapsedIds.has(c.id);
        const childCount = c.replies?.length ?? 0;
        const avatarSize = depth === 0 ? 24 : 20;
        const avatar = renderProfileAvatar(c.playerId || c.authorHandle, avatarSize);

        if (isCollapsed) {
          return `
            <div class="vp-reddit-node ${depth > 0 ? 'is-reply' : ''}" data-cid="${escapeHtml(c.id)}">
              <div class="vp-reddit-collapsed-bar">
                <button type="button" class="vp-reddit-expand-btn" data-collapse="${escapeHtml(c.id)}" aria-label="Expand comment thread">+</button>
                ${avatar}
                <strong class="vp-reddit-author ${isMe ? 'is-me' : ''}">${escapeHtml(c.authorHandle)}${isMe ? ' (YOU)' : ''}</strong>
                <span>· ${escapeHtml(formatAgo(c.createdAt))}</span>
                <span>(${childCount + 1} ${childCount === 0 ? 'comment' : 'comments'} hidden)</span>
              </div>
            </div>
          `;
        }

        const showReplyBox = depth === 0 && this.replyTarget?.rootId === rootId;
        const prefill = this.replyTarget?.mentionHandle ? `@${this.replyTarget.mentionHandle} ` : '';
        const replyBox = showReplyBox
          ? `<form class="vp-reddit-reply-form" data-r-form="${escapeHtml(rootId)}">
              <input class="vp-comm-input" maxlength="500" minlength="2" placeholder="Write a reply…" value="${escapeHtml(prefill)}" required />
              <button type="submit" class="vp-comm-btn primary">REPLY</button>
              <button type="button" class="vp-comm-btn ghost" data-r-cancel>CANCEL</button>
            </form>`
          : '';

        const childrenHtml =
          childCount > 0
            ? `<div class="vp-reddit-children">${c.replies.map((r) => renderNode(r, depth + 1, rootId)).join('')}</div>`
            : '';

        return `
          <div class="vp-reddit-node ${depth > 0 ? 'is-reply' : ''}" data-cid="${escapeHtml(c.id)}">
            <div class="vp-reddit-row">
              <div class="vp-reddit-gutter">
                ${avatar}
                <button type="button" class="vp-reddit-rail-btn" data-collapse="${escapeHtml(c.id)}" title="Collapse thread" aria-label="Collapse thread">
                  <span class="vp-reddit-rail-line"></span>
                </button>
              </div>
              <div class="vp-reddit-main">
                <div class="vp-reddit-head">
                  <strong class="vp-reddit-author ${isMe ? 'is-me' : ''}">${escapeHtml(c.authorHandle)}${isMe ? ' (YOU)' : ''}</strong>
                  <span>· ${escapeHtml(formatAgo(c.createdAt))}</span>
                </div>
                <div class="vp-reddit-body">${escapeHtml(c.body)}</div>
                <div class="vp-reddit-actions">
                  <button type="button" class="vp-reddit-pill-btn ${c.likedByMe ? 'active' : ''}" data-vote="${escapeHtml(c.id)}" aria-pressed="${c.likedByMe}">
                    ▲ ${c.likesCount}
                  </button>
                  <button type="button" class="vp-reddit-pill-btn" data-reply-root="${escapeHtml(rootId)}" data-reply-author="${escapeHtml(depth > 0 ? c.authorHandle : '')}">
                    Reply
                  </button>
                  <button type="button" class="vp-reddit-pill-btn" data-collapse="${escapeHtml(c.id)}">
                    [–] Hide
                  </button>
                  ${
                    isMe
                      ? `<button type="button" class="vp-reddit-pill-btn danger" data-del="${escapeHtml(c.id)}">Delete</button>`
                      : `<button type="button" class="vp-reddit-pill-btn" data-rep="${escapeHtml(c.id)}">Report</button>`
                  }
                </div>
                ${replyBox}
                ${childrenHtml}
              </div>
            </div>
          </div>
        `;
      };

      const loadMoreHtml =
        this.commentsCursor != null
          ? `<div style="display:flex;justify-content:center;padding-top:6px;">
              <button type="button" class="vp-comm-btn ghost" data-c-more ${this.commentsLoadingMore ? 'disabled' : ''}>
                ${this.commentsLoadingMore ? 'Loading…' : 'Load more comments'}
              </button>
            </div>`
          : '';

      listEl.innerHTML = `<div class="vp-reddit-tree">${this.commentsItems.map((c) => renderNode(c, 0, c.id)).join('')}</div>${loadMoreHtml}`;
    };

    const load = async (append = false): Promise<void> => {
      try {
        const res = await bgClient.getComments(
          'game',
          'void-parry',
          append ? this.commentsCursor : null,
          COMMENTS_PAGE_SIZE,
        );
        this.commentsItems = append ? [...this.commentsItems, ...res.items] : res.items;
        this.commentsCursor = res.nextCursor;
        renderList();
      } catch {
        if (!append) {
          listEl.innerHTML = '<div class="vp-comm-empty">Comments unavailable right now.</div>';
        }
      }
    };

    const findComment = (id: string): CommentItem | null => {
      for (const item of this.commentsItems) {
        if (item.id === id) return item;
        for (const r of item.replies) {
          if (r.id === id) return r;
        }
      }
      return null;
    };

    const removeComment = (id: string): void => {
      this.commentsItems = this.commentsItems
        .filter((c) => c.id !== id)
        .map((c) => ({ ...c, replies: c.replies.filter((r) => r.id !== id) }));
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
        await load(false);
      } catch (err) {
        status.textContent = err instanceof BgApiError ? err.message : 'Failed to post';
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'POST COMMENT';
      }
    });

    listEl.addEventListener('click', async (e) => {
      const el = e.target as HTMLElement;

      const moreBtn = el.closest<HTMLButtonElement>('[data-c-more]');
      if (moreBtn && !this.commentsLoadingMore && this.commentsCursor != null) {
        this.commentsLoadingMore = true;
        renderList();
        await load(true);
        this.commentsLoadingMore = false;
        renderList();
        return;
      }

      const collapseBtn = el.closest<HTMLButtonElement>('[data-collapse]');
      if (collapseBtn?.dataset.collapse) {
        const id = collapseBtn.dataset.collapse;
        if (this.collapsedIds.has(id)) {
          this.collapsedIds.delete(id);
        } else {
          this.collapsedIds.add(id);
        }
        renderList();
        return;
      }

      const voteBtn = el.closest<HTMLButtonElement>('[data-vote]');
      if (voteBtn?.dataset.vote) {
        const id = voteBtn.dataset.vote;
        const res = await bgClient.voteComment(id).catch(() => null);
        if (res) {
          const target = findComment(id);
          if (target) {
            target.likedByMe = res.liked;
            target.likesCount = res.likesCount;
          }
          renderList();
        }
        return;
      }

      const replyBtn = el.closest<HTMLButtonElement>('[data-reply-root]');
      if (replyBtn?.dataset.replyRoot) {
        const rootId = replyBtn.dataset.replyRoot;
        const mentionHandle = replyBtn.dataset.replyAuthor || undefined;
        if (
          this.replyTarget?.rootId === rootId &&
          (this.replyTarget.mentionHandle ?? undefined) === mentionHandle
        ) {
          this.replyTarget = null;
        } else {
          this.replyTarget = { rootId, mentionHandle };
        }
        renderList();
        const inputEl = listEl.querySelector<HTMLInputElement>('[data-r-form] input');
        if (inputEl) {
          inputEl.focus();
          inputEl.setSelectionRange(inputEl.value.length, inputEl.value.length);
        }
        return;
      }

      if (el.closest('[data-r-cancel]')) {
        this.replyTarget = null;
        renderList();
        return;
      }

      const delBtn = el.closest<HTMLButtonElement>('[data-del]');
      if (delBtn?.dataset.del) {
        const id = delBtn.dataset.del;
        await bgClient.deleteComment(id).catch(() => {});
        removeComment(id);
        renderList();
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
        await this.backend.ensureSession();
        await bgClient.postComment({
          targetType: 'game',
          targetId: 'void-parry',
          parentId: rf.dataset.rForm,
          body,
        });
        this.replyTarget = null;
        await load(false);
      } catch (err) {
        status.textContent = err instanceof BgApiError ? err.message : 'Reply failed';
      }
    });

    await load(false);
  }
}
