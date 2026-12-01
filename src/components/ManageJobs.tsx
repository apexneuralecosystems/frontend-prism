import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
    Briefcase, Users, CheckCircle, X, Clock, UserCheck, LogOut,
    ChevronDown, Mail, FileText, Download, Calendar, Menu, UserCircle, RefreshCw, Cloud
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { authenticatedFetch, clearAuthAndRedirect, refreshAccessToken } from '../utils/auth';
import { API_ENDPOINTS, API_BASE_URL, getStorageUrl, fetchPresignedStorageUrl, parseServerDate } from '../config/api';
import { JdScoreBadge, getJdScore } from './AiEvaluation';
import { CandidateName } from './CandidateProfileModal';
import { BulkAddCandidatesModal } from './BulkAddCandidatesModal';
import { Bot as IcBot, User as IcUser, Mail as IcMail, Info as IcInfo } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { ThemeToggle } from './ThemeToggle';

// Two-letter initials for the candidate avatar (display only).
const initialsOf = (name?: string) =>
    (name || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('') || '?';

// Manage Jobs visual layer. Inline styles in this file predate the design system, so these
// rules (scoped to mj-* hooks) normalise rows, buttons, panels and dialogs to the PRISM tokens.
const MJ_CSS = `
.mj-root [data-pipeline] [data-stage="rejected"] { position: sticky; right: 0; z-index: 1; background: var(--surface) !important; opacity: 1 !important; color: var(--text-subtle) !important; }
.mj-root [data-pipeline] [data-stage="rejected"][aria-current] { color: var(--text) !important; }
.mj-root [data-pipeline] [data-stage]:focus-visible { outline: none; box-shadow: inset 0 -2px 0 var(--accent), inset 0 0 0 2px var(--accent-border) !important; }
.mj-root [data-mj-toolbar] button:focus-visible { outline: none; box-shadow: var(--focus-ring) !important; }

.mj-main > div { border-radius: 12px !important; box-shadow: none !important; }
.mj-main > div > div { padding: 20px !important; }
.mj-main > div > div > div:not([data-testid]) { gap: 8px !important; }

/* candidate rows */
.mj-cand { background: var(--surface) !important; border: 1px solid var(--border) !important; border-radius: 10px !important; padding: 12px 16px !important; box-shadow: none !important; transform: none !important; transition: border-color 150ms ease !important; }
.mj-cand:hover { border-color: var(--border-strong) !important; }
.mj-cand-head { display: flex; align-items: center !important; justify-content: space-between; flex-wrap: wrap; gap: 10px 16px !important; margin: 0 !important; }
.mj-cand-head .cand-id { flex: 1 1 240px !important; min-width: 0 !important; }
.mj-cand-head h3, .mj-cand-name { font-size: 14px !important; font-weight: 600 !important; line-height: 1.35 !important; color: var(--text) !important; margin: 0 0 2px !important; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mj-cand-head .cand-id p { font-size: 13px !important; color: var(--text-muted) !important; }
.mj-cand-sub { margin: 0; display: flex; flex-wrap: wrap; gap: 2px 14px; font-size: 13px; color: var(--text-muted); min-width: 0; }
.mj-cand-email { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; max-width: 100%; }
.mj-cand-applied { color: var(--text-subtle); }
.mj-actions { margin-left: auto !important; gap: 6px !important; flex-wrap: wrap !important; justify-content: flex-end; flex-shrink: 1 !important; min-width: 0; }
@media (max-width: 640px) {
  .mj-actions { margin-left: 48px !important; justify-content: flex-start; }
  .mj-main > div > div { padding: 12px !important; }
  .mj-cand { padding: 12px !important; }
}

/* buttons */
.mj-root .mj-btn { height: 32px !important; padding: 0 12px !important; font-family: inherit; font-size: 13px !important; font-weight: 500 !important; line-height: 1 !important; letter-spacing: 0 !important; border-radius: 8px !important; display: inline-flex !important; align-items: center !important; justify-content: center !important; gap: 6px !important; white-space: nowrap !important; box-shadow: none !important; transform: none !important; min-width: 0 !important; text-decoration: none !important; cursor: pointer; flex: 0 0 auto; box-sizing: border-box; }
.mj-root .mj-btn--lg { height: 40px !important; padding: 0 16px !important; font-size: 14px !important; font-weight: 600 !important; border-radius: 10px !important; }
.mj-root .mj-btn--secondary { background: var(--surface) !important; color: var(--text) !important; border: 1px solid var(--border-strong) !important; }
.mj-root .mj-btn--secondary:hover:not(:disabled) { background: var(--surface-3) !important; }
.mj-root .mj-btn--primary { background: var(--primary) !important; color: var(--primary-contrast) !important; border: 1px solid var(--primary) !important; }
.mj-root .mj-btn--primary:hover:not(:disabled) { background: var(--primary-hover) !important; border-color: var(--primary-hover) !important; }
.mj-root .mj-btn--accent { background: var(--cta) !important; color: #ffffff !important; border: 1px solid var(--cta) !important; }
.mj-root .mj-btn--accent:hover:not(:disabled) { background: var(--cta-hover) !important; border-color: var(--cta-hover) !important; }
.mj-root .mj-btn--danger { background: var(--surface) !important; color: var(--danger-text) !important; border: 1px solid var(--danger-border) !important; }
.mj-root .mj-btn--danger:hover:not(:disabled) { background: var(--danger-soft) !important; }
.mj-root .mj-btn--ghost { background: transparent !important; color: var(--accent-text) !important; border: 1px solid transparent !important; padding: 0 8px !important; }
.mj-root .mj-btn--ghost:hover { background: var(--accent-soft) !important; }
.mj-root .mj-btn:disabled { background: var(--surface-3) !important; color: var(--text-subtle) !important; border-color: var(--border) !important; cursor: not-allowed !important; }
.mj-root .mj-btn:focus-visible, .mj-root .mj-icon-btn:focus-visible { outline: none !important; box-shadow: var(--focus-ring) !important; }
.mj-chev { transition: transform 150ms ease; transform: rotate(-90deg); flex: 0 0 auto; }
.mj-chev[data-open="true"] { transform: none; }
.mj-root .mj-icon-btn { width: 32px; height: 32px; padding: 0 !important; border-radius: 8px !important; background: transparent !important; border: 1px solid transparent !important; display: inline-flex !important; align-items: center; justify-content: center; cursor: pointer; flex: 0 0 auto; }
.mj-root .mj-icon-btn:hover { background: var(--surface-3) !important; }
.mj-root .mj-icon-btn svg { color: var(--text-muted) !important; width: 18px !important; height: 18px !important; }

/* status select in dense rows */
.mj-status { position: relative; min-width: 0 !important; }
.mj-status select { height: 32px !important; width: 100%; min-width: 168px; padding: 0 30px 0 12px !important; font-family: inherit; font-size: 13px !important; font-weight: 500 !important; color: var(--text) !important; background: var(--surface) !important; border: 1px solid var(--border-strong) !important; border-radius: 999px !important; box-shadow: none !important; appearance: none; cursor: pointer; }
.mj-status select:focus { border-color: var(--accent) !important; box-shadow: var(--focus-ring) !important; }
.mj-spinner { width: 14px; height: 14px; border: 2px solid var(--accent); border-top-color: transparent; border-radius: 50%; animation: spin 1s linear infinite; margin-top: 8px; }

/* pills */
.mj-pill { display: inline-block; height: 24px; line-height: 22px; padding: 0 10px; border-radius: 999px; font-size: 13px; font-weight: 500; white-space: nowrap; background: var(--surface-3); color: var(--text-2); border: 1px solid var(--border); }
.mj-pill::first-letter { text-transform: uppercase; }
.mj-pill[data-status="rejected"] { background: var(--danger-soft); color: var(--danger-text); border-color: var(--danger-border); }
.mj-pill[data-status="on_hold"] { background: var(--warning-soft); color: var(--warning-text); border-color: var(--warning-border); }
.mj-pill[data-status="selected"], .mj-pill[data-status="offer_accepted"] { background: var(--success-soft); color: var(--success-text); border-color: var(--success-border); }
.mj-pill[data-status="hr_decision"] { background: var(--accent-soft); color: var(--accent-text); border-color: var(--accent-border); }

/* expanded details */
.mj-details { margin-top: 12px !important; padding: 16px !important; background: var(--surface-2) !important; border: 1px solid var(--border) !important; border-radius: 10px !important; font-size: 13px !important; display: flex; flex-direction: column; gap: 14px; }
.mj-details > div { margin: 0 !important; padding: 0 !important; background: transparent !important; border: none !important; border-radius: 0 !important; max-height: none !important; overflow: visible !important; }
.mj-details > div p { font-size: 13px !important; color: var(--text-2) !important; }
.mj-details > div p > span[style] { color: var(--text-muted) !important; font-weight: 500 !important; }
.mj-details a { color: var(--accent-text) !important; font-weight: 500 !important; }
.mj-details > div + div { border-top: 1px solid var(--border) !important; padding-top: 14px !important; }
.mj-details > .mj-pre { white-space: pre-wrap; font-size: 13px; color: var(--text-2); line-height: 1.6; max-height: 320px !important; overflow-y: auto !important; border-top: none !important; padding-top: 0 !important; }
.mj-kv { display: grid !important; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px 24px; line-height: 1.45 !important; font-size: 13px !important; }
.mj-kv > p { grid-column: 1 / -1; margin: 4px 0 0 !important; padding-top: 14px; border-top: 1px solid var(--border); font-size: 14px !important; font-weight: 600 !important; color: var(--text) !important; }
.mj-kv > p:first-child { margin: 0 !important; padding-top: 0; border-top: none; }
.mj-kv > div { margin: 0 !important; min-width: 0; }
.mj-kv > div > p > span:first-child { display: block; font-size: 13px !important; font-weight: 500 !important; color: var(--text-muted) !important; margin-bottom: 2px; }
.mj-kv > div > p > span:last-child { display: block; margin-left: 0 !important; font-size: 13px !important; color: var(--text) !important; overflow-wrap: anywhere; }

/* rounds history */
.mj-rounds { margin-top: 12px !important; display: flex; flex-direction: column; gap: 10px !important; }
.mj-rounds > div > p:first-child, .mj-rounds > p { font-size: 13px !important; font-weight: 600 !important; color: var(--text) !important; }
.mj-rounds > div > div:first-child:not(.mj-round) { background: transparent !important; border: none !important; padding: 0 !important; margin-bottom: 8px !important; }
.mj-rounds > div > div:first-child:not(.mj-round) p { color: var(--text) !important; font-size: 13px !important; font-weight: 600 !important; }
.mj-round { background: var(--surface) !important; border: 1px solid var(--border) !important; border-radius: 10px !important; padding: 14px 16px !important; box-shadow: none !important; font-size: 13px !important; color: var(--text-2); margin-bottom: 0 !important; position: relative; }
.mj-round + .mj-round { margin-top: 8px !important; }
.mj-round p { font-size: 13px !important; line-height: 1.5 !important; color: var(--text-2) !important; }
.mj-round p > span[style]:first-child { color: var(--text-muted) !important; font-weight: 500 !important; }
.mj-round > p:first-child, .mj-round > div:first-child p, .mj-round-title { font-size: 14px !important; font-weight: 600 !important; color: var(--text) !important; }
.mj-round-title { margin: 0 0 4px !important; }
.mj-round-title span { color: var(--text-muted); font-weight: 500; }
.mj-round [style*="surface-glass"] { background: transparent !important; padding: 0 !important; margin: 4px 0 0 !important; }
.mj-round [style*="soft"] { border-radius: 8px !important; }
.mj-round > div:first-child > span, .mj-round > div[style*="position: absolute"] { font-size: 12px !important; font-weight: 500 !important; border-radius: 999px !important; padding: 2px 8px !important; }
.mj-round .mj-btn { align-self: center !important; margin: 0 !important; }
.mj-round > div[style*="flex-direction: column"] { flex-direction: row !important; flex-wrap: wrap; align-items: center !important; gap: 8px !important; margin: 10px 0 6px !important; }
.mj-round > div:first-child > span { white-space: nowrap !important; flex-shrink: 0; }
.mj-root #mj-order { width: auto !important; min-width: 0 !important; flex: 0 0 auto !important; }
.mj-round [style*="border-top"] { border-top-color: var(--border) !important; }
.mj-dl { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 8px 20px; margin: 8px 0 0; }
.mj-dl > div { min-width: 0; }
.mj-dl dt { color: var(--text-muted); font-size: 13px; font-weight: 500; }
.mj-dl dd { margin: 0; color: var(--text); font-size: 13px; overflow-wrap: anywhere; }
.mj-link { color: var(--accent-text); text-decoration: none; }
.mj-link:hover { text-decoration: underline; }
.mj-feedback { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--border); }
.mj-feedback-title { margin: 0 0 8px; font-size: 13px; font-weight: 600; color: var(--text); }
.mj-reason { margin: 10px 0 0 !important; font-size: 13px; color: var(--text-2); }
.mj-reason span { color: var(--text-muted); font-weight: 500; }
.mj-section-title { font-size: 13px !important; font-weight: 600 !important; color: var(--text) !important; margin: 0 0 8px !important; }
.mj-vo-toggle, .mj-vo-actions { margin-top: 12px; display: flex; flex-wrap: wrap; gap: 6px; }

/* scores */
.mj-scorebars { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); gap: 8px 24px; margin: 4px 0 0; }
.mj-scorebar { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(56px, 1fr) 36px; align-items: center; gap: 10px; font-size: 13px; }
.mj-scorebar-label { color: var(--text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mj-scorebar-track { display: block; height: 6px; border-radius: 999px; background: var(--surface-4); overflow: hidden; }
.mj-scorebar-track > span { display: block; height: 100%; border-radius: 999px; background: var(--accent); }
.mj-scorebar-value { color: var(--text); font-weight: 600; font-variant-numeric: tabular-nums; text-align: right; }
.mj-avg { display: inline-block !important; background: var(--surface-3) !important; color: var(--text) !important; font-weight: 600 !important; font-size: 13px !important; padding: 4px 10px !important; border-radius: 999px !important; margin: 12px 0 0 !important; border: 1px solid var(--border); }

/* HR decision + rejected */
.mj-panel-intro { font-size: 13px !important; color: var(--text-muted) !important; margin: 0 0 14px !important; }
.mj-hr-bar { padding: 10px 16px; background: var(--surface-2); border-bottom: 1px solid var(--border); }
.mj-hr-bar > span { font-size: 13px !important; font-weight: 500 !important; padding: 2px 10px !important; border: 1px solid var(--accent-border); }
.mj-hr-card[data-hold="true"] { border-color: var(--warning-border) !important; }
.mj-hr-card[data-hold="true"] .mj-hr-bar > span { border-color: var(--warning-border); }
.mj-hr-card > .mj-cand { border: none !important; border-radius: 0 !important; padding: 14px 16px !important; }
.mj-rejected > div { margin-bottom: 8px !important; }
.mj-hr-card .mj-vo-status { display: none !important; }
.mj-rejected .cand-avatar { opacity: 0.7; }

/* empty states */
.mj-root .mj-empty { text-align: center !important; padding: 48px 16px !important; background: transparent !important; border: 1px dashed var(--border-strong) !important; border-radius: 10px !important; color: var(--text-muted) !important; font-size: 14px !important; margin: 0 !important; }
.mj-root .mj-empty svg { width: 24px !important; height: 24px !important; color: var(--text-subtle) !important; margin: 0 auto 10px !important; display: block; }
.mj-root .mj-empty p { font-size: 14px !important; color: var(--text-muted) !important; }

/* dialogs */
.mj-overlay { background: rgba(10, 12, 15, 0.55) !important; backdrop-filter: blur(2px) !important; padding: 16px !important; }
.mj-modal { border: 1px solid var(--border) !important; border-radius: 12px !important; box-shadow: 0 24px 64px rgba(0, 0, 0, 0.28) !important; max-height: calc(100vh - 32px) !important; overflow-y: auto !important; }
.mj-modal--wide { overflow: hidden !important; }
.mj-modal > div:first-child:not(.mj-form) { background: var(--surface) !important; padding: 16px 20px !important; border-bottom: 1px solid var(--border) !important; gap: 12px; }
.mj-modal--padded > div:first-child { padding: 0 !important; border-bottom: none !important; }
.mj-modal h3 { font-size: 16px !important; font-weight: 600 !important; color: var(--text) !important; }
.mj-modal h3 + p { font-size: 13px !important; color: var(--text-muted) !important; display: flex; align-items: center; flex-wrap: wrap; }
.mj-meta-sep { display: inline-block; width: 1px; height: 12px; background: var(--border-strong); margin: 0 10px; }
.mj-form { padding: 20px !important; }
.mj-form > div { gap: 18px !important; }
.mj-modal label, .mj-offer label { font-size: 13px !important; font-weight: 500 !important; color: var(--text-2) !important; }
.mj-form > div > div > label { margin-bottom: 6px !important; }
.mj-modal select, .mj-modal input:not([type="checkbox"]):not([type="radio"]), .mj-modal textarea,
.mj-offer select, .mj-offer input:not([type="checkbox"]):not([type="radio"]), .mj-offer textarea {
  height: 40px !important; width: 100%; box-sizing: border-box; padding: 0 12px !important; font-family: inherit !important; font-size: 14px !important; font-weight: 400 !important;
  color: var(--text) !important; background: var(--surface) !important; border: 1px solid var(--border-strong) !important; border-radius: 10px !important; box-shadow: none !important; outline: none;
}
.mj-modal select { padding-right: 36px !important; appearance: none; }
.mj-offer select { padding-right: 8px !important; }
.mj-round [style*="warning-soft"]:not(.mj-btn), .mj-round [style*="success-soft"]:not(.mj-btn) { text-align: left !important; padding: 10px 12px !important; margin-top: 10px !important; }
.mj-modal textarea, .mj-offer textarea { height: auto !important; min-height: 88px; padding: 10px 12px !important; line-height: 1.5 !important; resize: vertical; }
.mj-modal select:focus, .mj-modal input:focus, .mj-modal textarea:focus, .mj-offer select:focus, .mj-offer input:focus, .mj-offer textarea:focus { border-color: var(--accent) !important; box-shadow: var(--focus-ring) !important; }
.mj-ai-panel { background: var(--surface-2) !important; border: 1px solid var(--border) !important; border-radius: 10px !important; padding: 14px !important; margin-top: 0 !important; }
.mj-ai-panel > label:first-child { margin: 0 !important; gap: 10px !important; }
.mj-ai-panel > label:first-child span { color: var(--text) !important; font-weight: 600 !important; font-size: 14px !important; }
.mj-ai-panel > p { margin: 6px 0 0 26px !important; font-size: 13px !important; color: var(--text-muted) !important; }
.mj-ai-panel > div { margin: 14px 0 0 !important; gap: 12px !important; }
.mj-ai-panel > div label { gap: 6px !important; }
.mj-ai-panel > div label > span { color: var(--text-muted) !important; font-size: 13px !important; }
.mj-ai-panel input[type="checkbox"], [data-testid="final-round-option"] input[type="checkbox"] { width: 16px !important; height: 16px !important; accent-color: var(--accent) !important; }
[data-testid="final-round-option"] { margin: 0 !important; padding: 12px 14px !important; border-radius: 10px !important; }
[data-testid="final-round-option"] strong { font-weight: 600; color: var(--text); }
[data-testid="final-round-option"] span span { font-size: 13px !important; color: var(--text-muted) !important; line-height: 1.45; margin-top: 2px !important; }
.mj-form [style*="danger-border"] { margin: 0 !important; padding: 10px 12px !important; border-radius: 10px !important; background: var(--danger-soft) !important; font-size: 13px !important; }
.mj-form > div > div:last-child:has(> .mj-btn) { margin-top: 4px !important; justify-content: flex-end; gap: 8px !important; }
.mj-form > div > div:last-child > .mj-btn { flex: 0 0 auto !important; }
@media (max-width: 480px) { .mj-form > div > div:last-child > .mj-btn { flex: 1 1 0 !important; } }

/* offer form */
.mj-offer { margin-top: 12px !important; padding: 16px !important; border-radius: 10px !important; box-shadow: none !important; background: var(--surface-2) !important; border: 1px solid var(--border) !important; }
.mj-offer > div:first-child { border-bottom: 1px solid var(--border) !important; }
.mj-offer > div:first-child > div:first-child { background: var(--surface) !important; border: 1px solid var(--border); width: 32px !important; height: 32px !important; border-radius: 8px !important; box-shadow: none !important; }
.mj-offer > div:first-child > div:first-child svg { color: var(--text-2) !important; }
.mj-offer h4 { color: var(--text) !important; font-size: 14px !important; font-weight: 600 !important; letter-spacing: 0 !important; }
.mj-offer h4 + p { color: var(--text-muted) !important; font-weight: 400 !important; }
.mj-offer label { margin-bottom: 6px !important; }
.mj-offer > div:last-child { justify-content: flex-end; gap: 8px !important; }
.mj-offer > div:last-child > .mj-btn { flex: 0 0 auto !important; }
@media (max-width: 560px) { .mj-offer > div:nth-child(2) { grid-template-columns: 1fr !important; } .mj-offer > div:last-child > .mj-btn { flex: 1 1 0 !important; } }

/* AI evaluation results */
.mj-eval-wrap { padding: 20px 22px; border-bottom: 1px solid var(--border); background: var(--surface); max-height: 46vh; overflow-y: auto; flex: 0 0 auto; }
.mj-eval { --tone: var(--accent); display: flex; flex-direction: column; gap: 16px; }
.mj-eval[data-tone="mid"] { --tone: var(--warning-text); }
.mj-eval[data-tone="low"] { --tone: var(--danger-text); }
.mj-eval-head { display: flex; gap: 18px; align-items: center; }
.mj-eval-ring { --p: 0; position: relative; width: 84px; height: 84px; flex: 0 0 auto; border-radius: 50%; display: grid; place-items: center; background: conic-gradient(var(--tone) calc(var(--p) * 1%), var(--surface-4) 0); }
.mj-eval-ring::before { content: ""; position: absolute; inset: 6px; border-radius: 50%; background: var(--surface); }
.mj-eval-num { position: relative; display: flex; flex-direction: column; align-items: center; font-size: 26px; font-weight: 600; line-height: 1; color: var(--text); font-variant-numeric: tabular-nums; letter-spacing: -0.02em; }
.mj-eval-of { font-size: 12px; font-weight: 500; color: var(--text-muted); letter-spacing: 0; margin-top: 2px; }
.mj-eval-kicker { font-size: 13px; color: var(--text-muted); }
.mj-eval-label { font-size: 18px; font-weight: 600; color: var(--text); margin-top: 2px; }
.mj-eval-summary { margin: 6px 0 0; font-size: 14px; line-height: 1.55; color: var(--text-2); }
.mj-eval-subs { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 10px 28px; padding-top: 14px; border-top: 1px solid var(--border); }
.mj-eval-lists { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px 28px; }
.mj-eval-lists h4 { margin: 0 0 8px; font-size: 13px; font-weight: 600; color: var(--text); }
.mj-eval-lists ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.mj-eval-lists li { position: relative; padding-left: 16px; font-size: 14px; line-height: 1.5; color: var(--text-2); }
.mj-eval-lists li::before { content: ""; position: absolute; left: 2px; top: 0.6em; width: 6px; height: 6px; border-radius: 50%; background: var(--accent); }
.mj-eval-lists ul[data-kind="gap"] li::before { background: var(--warning-text); }
.mj-eval-notes summary { cursor: pointer; font-size: 13px; font-weight: 500; color: var(--text-muted); }
.mj-eval-notes p, .mj-eval-text { margin: 8px 0 0; white-space: pre-wrap; font-size: 14px; line-height: 1.6; color: var(--text-2); }
@media (max-width: 480px) { .mj-eval-head { align-items: flex-start; } .mj-eval-ring { width: 68px; height: 68px; } .mj-eval-num { font-size: 22px; } .mj-eval-wrap { padding: 16px; } }

/* transcript chat */
.mj-chat { display: flex; flex-direction: column; gap: 14px; }
.mj-msg { display: flex; gap: 10px; align-items: flex-start; max-width: 86%; }
.mj-msg[data-role="candidate"] { flex-direction: row-reverse; align-self: flex-end; }
.mj-msg-avatar { width: 28px; height: 28px; flex: 0 0 auto; border-radius: 50%; display: grid; place-items: center; background: var(--surface-3); color: var(--text-2); border: 1px solid var(--border); }
.mj-msg[data-role="ai"] .mj-msg-avatar { background: var(--primary); color: var(--primary-contrast); border-color: transparent; }
.mj-msg-body { min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.mj-msg[data-role="candidate"] .mj-msg-body { align-items: flex-end; }
.mj-msg-meta { display: flex; gap: 8px; font-size: 13px; font-weight: 500; color: var(--text-muted); }
.mj-msg-time { font-weight: 400; color: var(--text-subtle); font-variant-numeric: tabular-nums; }
.mj-msg-bubble { padding: 10px 14px; border-radius: 12px; font-size: 14px; line-height: 1.55; color: var(--text); background: var(--surface-3); border: 1px solid var(--border); overflow-wrap: anywhere; white-space: pre-wrap; }
.mj-msg[data-role="ai"] .mj-msg-bubble { border-top-left-radius: 4px; }
.mj-msg[data-role="candidate"] .mj-msg-bubble { background: var(--accent-soft); border-color: var(--accent-border); border-top-right-radius: 4px; }
@media (max-width: 640px) { .mj-msg { max-width: 100%; } }
`;

const sentenceCase = (key: string) => {
    const t = key.replace(/_/g, ' ').trim().replace(/\bjd\b/gi, 'JD').replace(/\bai\b/gi, 'AI');
    return t.charAt(0).toUpperCase() + t.slice(1);
};

// Interviewer ratings (1-5) as small labelled bars (display only).
const ScoreBars = ({ scores }: { scores: Record<string, any> }) => (
    <div className="mj-scorebars">
        {Object.entries(scores || {}).map(([key, value]: [string, any]) => {
            const pct = Math.max(0, Math.min(100, ((Number(value) || 0) / 5) * 100));
            return (
                <div key={key} className="mj-scorebar">
                    <span className="mj-scorebar-label">{sentenceCase(key)}</span>
                    <span className="mj-scorebar-track" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
                    <span className="mj-scorebar-value">{value}/5</span>
                </div>
            );
        })}
    </div>
);

// AI interview evaluation (llm_evaluation) as a results view (display only).
const EvalResults = ({ ev }: { ev: any }) => {
    const score = Math.max(0, Math.min(100, Number(ev?.score) || 0));
    const tone = score >= 70 ? 'good' : score >= 50 ? 'mid' : 'low';
    const label = score >= 70 ? 'Strong match' : score >= 50 ? 'Partial match' : 'Weak match';
    const subs = ev?.sub_scores && typeof ev.sub_scores === 'object' ? Object.entries(ev.sub_scores as Record<string, any>) : [];
    const strengths: string[] = Array.isArray(ev?.strengths) ? ev.strengths : [];
    const gaps: string[] = [
        ...(Array.isArray(ev?.concerns) ? ev.concerns : []),
        ...(Array.isArray(ev?.gaps) ? ev.gaps : []),
    ];
    const structured = subs.length > 0 || strengths.length > 0 || gaps.length > 0;
    return (
        <section className="mj-eval" data-tone={tone}>
            <div className="mj-eval-head">
                <div className="mj-eval-ring" style={{ ['--p' as any]: score }}>
                    <span className="mj-eval-num"><span className="sr-paren">Score: </span>{ev.score}<span className="mj-eval-of">/100</span></span>
                </div>
                <div style={{ minWidth: 0 }}>
                    <div className="mj-eval-kicker">Panel evaluation</div>
                    <div className="mj-eval-label">{label}</div>
                    {structured && ev.summary && <p className="mj-eval-summary">{ev.summary}</p>}
                </div>
            </div>
            {subs.length > 0 && (
                <div className="mj-eval-subs">
                    {subs.map(([k, v]) => {
                        const pct = Math.max(0, Math.min(100, Number(v) || 0));
                        return (
                            <div key={k} className="mj-scorebar">
                                <span className="mj-scorebar-label">{sentenceCase(k)}</span>
                                <span className="mj-scorebar-track" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
                                <span className="mj-scorebar-value">{Number(v) || 0}</span>
                            </div>
                        );
                    })}
                </div>
            )}
            {(strengths.length > 0 || gaps.length > 0) && (
                <div className="mj-eval-lists">
                    {strengths.length > 0 && (
                        <div>
                            <h4>Strengths</h4>
                            <ul data-kind="strength">{strengths.map((s, i) => <li key={i}>{s}</li>)}</ul>
                        </div>
                    )}
                    {gaps.length > 0 && (
                        <div>
                            <h4>Gaps</h4>
                            <ul data-kind="gap">{gaps.map((s, i) => <li key={i}>{s}</li>)}</ul>
                        </div>
                    )}
                </div>
            )}
            {ev.suggestion && (structured ? (
                <details className="mj-eval-notes">
                    <summary>Full evaluation notes</summary>
                    <p>{ev.suggestion}</p>
                </details>
            ) : (
                <p className="mj-eval-text">{ev.suggestion}</p>
            ))}
        </section>
    );
};

interface Job {
    job_id: string;
    role: string;
    location: string;
    company: {
        name: string;
        email: string;
    };
    jobStatus?: 'open' | 'ongoing';
}

interface Applicant {
    _id: string;
    job_id: string;
    name: string;
    email: string;
    status: string;
    applied_at: string;
    resume_url?: string;
    additional_details?: string;
    ongoing_rounds?: any[];
    previous_rounds?: any[];
    profile?: {
        name: string;
        resume_url: string;
        parsed_resume_data?: any;
        additional_details?: string;
    };
}

export function ManageJobs() {
    const navigate = useNavigate();
    const [ongoingJobs, setOngoingJobs] = useState<Job[]>([]);
    const [selectedJobId, setSelectedJobId] = useState<string>('');
    const [applicants, setApplicants] = useState<Applicant[]>([]);
    const [loading, setLoading] = useState(true);
    const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);
    const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
    const [userData, setUserData] = useState<any>(null);
    const [activeTab, setActiveTab] = useState<'pending' | 'decision_review' | 'ongoing' | 'conduct_rounds' | 'hr_decision' | 'selected' | 'invitation_sent' | 'offer_sent' | 'offer_accepted' | 'rejected'>('pending');
    
    // Schedule Interview form state
    const [teams, setTeams] = useState<any[]>([]);
    const [showScheduleForm, setShowScheduleForm] = useState<string | null>(null);
    const [scheduleFormError, setScheduleFormError] = useState<string | null>(null);
    const [selectedRound, setSelectedRound] = useState<string>('');
    const [selectedTeam, setSelectedTeam] = useState<string>('');
    const [selectedLocationType, setSelectedLocationType] = useState<string>('');
    const [isAIInterview, setIsAIInterview] = useState<boolean>(false);
    const [isFinalRound, setIsFinalRound] = useState<boolean>(false);
    const [mustAskText, setMustAskText] = useState<string>('');
    const [aiSettings, setAiSettings] = useState({
        num_questions: 6,
        difficulty: 'medium',
        interview_type: 'mixed',
        duration_minutes: 20,
        focus_areas: '',
    });
    
    // Offer form state
    const [showOfferForm, setShowOfferForm] = useState<string | null>(null);
    const [offerStartDate, setOfferStartDate] = useState<string>('');
    const [offerEndDate, setOfferEndDate] = useState<string>('');
    const [offerDuration, setOfferDuration] = useState<string>('');
    const [offerCtc, setOfferCtc] = useState<string>('');
    const [offerCurrency, setOfferCurrency] = useState<'INR' | 'USD'>('INR');
    const [offerPayFrequency, setOfferPayFrequency] = useState<string>('monthly');
    const [offerBenefits, setOfferBenefits] = useState<string>('');
    const [sendingOffer, setSendingOffer] = useState(false);
    
    // Expandable details state
    const [expandedDetails, setExpandedDetails] = useState<Set<string>>(new Set());
    const [expandedRounds, setExpandedRounds] = useState<Set<string>>(new Set());

    // Review request state
    const [showReviewModal, setShowReviewModal] = useState<string | null>(null);
    const [reviewEmail, setReviewEmail] = useState('');
    const [sendingReview, setSendingReview] = useState(false);
    const [selectedApplicant, setSelectedApplicant] = useState<Applicant | null>(null);

    // AI Interview transcript state
    const [showTranscriptModal, setShowTranscriptModal] = useState(false);
    const [selectedTranscript, setSelectedTranscript] = useState<any>(null);
    const [presignedVideoUrl, setPresignedVideoUrl] = useState<string | null>(null);
    const [loadingPresignedVideo, setLoadingPresignedVideo] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [menuHovered, setMenuHovered] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [sendingInvite, setSendingInvite] = useState(false);
    // HR can list the best AI job-match first (remembered on this browser)
    const [sortByScore, setSortByScore] = useState<boolean>(() => { try { return localStorage.getItem('mj_sort_score') === '1'; } catch { return false; } });
    const [showBulkAdd, setShowBulkAdd] = useState(false);
    const [sfPushing, setSfPushing] = useState(false);
    const [sfPushResult, setSfPushResult] = useState<{ jobId: string; alreadyPushed: boolean; message: string } | null>(null);
    const [sfPushError, setSfPushError] = useState<string | null>(null);
    
    // Make setters globally accessible to bypass closure issues
    (window as any).openTranscriptModal = (data: any) => {
        setSelectedTranscript(data);
        setShowTranscriptModal(true);
    };

    // Round options for interview scheduling
    const roundOptions = [
        'Initial Screening Round',
        'Technical Round 1',
        'Technical Round 2',
        'Managerial Round',
        'Final Technical Round',
        'Discussion Round',
        'Negotiation / Offer Round'
    ];

    // When round changes to non–Initial Screening, clear AI interview so Team/Location dropdowns show
    useEffect(() => {
        if (selectedRound && selectedRound !== 'Initial Screening Round') {
            setIsAIInterview(false);
        }
    }, [selectedRound]);

    // Fetch presigned URL for S3 video when transcript modal shows video
    useEffect(() => {
        if (!showTranscriptModal || !selectedTranscript) {
            setPresignedVideoUrl(null);
            setLoadingPresignedVideo(false);
            return;
        }
        const raw = selectedTranscript.face_eye_metrics?.annotated_video_url || selectedTranscript.camera_recording_path;
        if (!raw) {
            setPresignedVideoUrl(null);
            return;
        }
        setLoadingPresignedVideo(true);
        setPresignedVideoUrl(null);
        fetchPresignedStorageUrl(raw, () => localStorage.getItem('access_token'))
            .then((url) => { setPresignedVideoUrl(url); setLoadingPresignedVideo(false); })
            .catch(() => { setPresignedVideoUrl(getStorageUrl(raw)); setLoadingPresignedVideo(false); });
    }, [showTranscriptModal, selectedTranscript]);

    const submitReviewRequest = async () => {
        if (!selectedJobId || !selectedApplicant || !reviewEmail) return;
        setSendingReview(true);
        setMessage(null);
        try {
            const res = await authenticatedFetch(
                API_ENDPOINTS.CREATE_REVIEW_REQUEST,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        job_id: selectedJobId,
                        applicant_email: selectedApplicant.email,
                        applicant_name: selectedApplicant.name,
                        reviewer_email: reviewEmail,
                        resume_url: selectedApplicant.resume_url || selectedApplicant.profile?.resume_url,
                        additional_details: selectedApplicant.additional_details || selectedApplicant.profile?.additional_details || ''
                    })
                },
                navigate
            );
            if (res && res.ok) {
                setMessage({ type: 'success', text: 'Review request sent successfully! Updating status...' });
                // Close modal first
                setShowReviewModal(null);
                setReviewEmail('');
                setSelectedApplicant(null);
                // Then update status and refresh
                await handleStatusChange(selectedApplicant.email, 'decision_pending_review');
                // Refresh applicants to show updated status
                await fetchApplicants(selectedJobId);
            } else {
                const err = await res?.json();
                setMessage({ type: 'error', text: err?.detail || 'Failed to send review request' });
            }
        } catch (e) {
            console.error('Failed to send review request', e);
            setMessage({ type: 'error', text: 'Failed to send review request' });
        } finally {
            setSendingReview(false);
        }
    };

    const loadTranscript = async (feedbackId: string) => {
        try {
            console.log('Fetching transcript for feedback_id:', feedbackId);
            
            // Get auth token
            const token = localStorage.getItem('access_token');
            if (!token) {
                alert('Please log in again');
                navigate('/auth');
                return;
            }
            
            const res = await fetch(
                `${API_BASE_URL}/api/interview-feedback/${feedbackId}`,
                {
                    method: 'GET',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    }
                }
            );
            
            if (res && res.ok) {
                const data = await res.json();
                console.log('Transcript data received:', data);
                console.log('Transcript array:', data.transcript);
                console.log('Transcript length:', data.transcript?.length);
                setSelectedTranscript(data);
                setShowTranscriptModal(true);
            } else {
                console.error('Failed to fetch transcript, status:', res?.status);
                alert('Failed to load transcript');
            }
        } catch (err) {
            console.error('Failed to load transcript:', err);
            alert('Failed to load transcript: ' + (err as Error).message);
        }
    };

    useEffect(() => {
        // Check authentication
        const token = localStorage.getItem('access_token');
        const storedUserData = localStorage.getItem('user');

        if (!token) {
            navigate('/auth');
            return;
        }

        if (storedUserData) {
            const parsedUser = JSON.parse(storedUserData);
            if (parsedUser.user_type !== 'organization') {
                navigate('/organization-profile');
                return;
            }
            setUserData(parsedUser);
        }

        fetchOngoingJobs();
    }, [navigate]);

    const fetchOngoingJobs = async () => {
        try {
            const [openRes, ongoingRes] = await Promise.all([
                authenticatedFetch(API_ENDPOINTS.ORGANIZATION_JOBPOST, { method: 'GET' }, navigate),
                authenticatedFetch(API_ENDPOINTS.ORGANIZATION_JOBPOST_ONGOING, { method: 'GET' }, navigate)
            ]);

            const openJobs: Job[] = (openRes?.ok ? ((await openRes.json()).jobs || []) : []).map((j: Job) => ({ ...j, jobStatus: 'open' as const }));
            const ongoingJobsList: Job[] = (ongoingRes?.ok ? ((await ongoingRes.json()).jobs || []) : []).map((j: Job) => ({ ...j, jobStatus: 'ongoing' as const }));
            // A job can briefly appear in both lists while it moves from open to ongoing; show it once
            const seenJobIds = new Set<string>();
            setOngoingJobs([...openJobs, ...ongoingJobsList].filter((j: any) => {
                if (!j?.job_id || seenJobIds.has(j.job_id)) return false;
                seenJobIds.add(j.job_id);
                return true;
            }));
        } catch (err) {
            console.error('Failed to fetch jobs:', err);
        } finally {
            setLoading(false);
        }
    };

    const fetchApplicants = async (jobId: string, opts: { silent?: boolean } = {}) => {
        if (!jobId) {
            setApplicants([]);
            return;
        }

        if (!opts.silent) setLoading(true);
        try {
            const res = await authenticatedFetch(
                API_ENDPOINTS.GET_JOB_APPLICANTS(jobId),
                { method: 'GET' },
                navigate
            );

            if (!res) {
                if (!opts.silent) setLoading(false);
                return;
            }

            if (res.ok) {
                const result = await res.json();
                // Ignore a late answer for a job that is no longer selected
                if (selectedJobIdRef.current === jobId) {
                    setApplicants(result.applicants || []);
                }
            }
        } catch (err) {
            console.error('Failed to fetch applicants:', err);
            if (!opts.silent) setMessage({ type: 'error', text: 'Error loading applicants' });
        } finally {
            if (!opts.silent) setLoading(false);
        }
    };

    // Keep the page up to date without a manual refresh:
    // quietly reload every 20 seconds while the tab is visible, and when the user comes back to the tab.
    const selectedJobIdRef = useRef<string>('');
    selectedJobIdRef.current = selectedJobId;
    const silentReloadRef = useRef<() => void>(() => {});
    silentReloadRef.current = () => {
        fetchOngoingJobs();
        if (selectedJobIdRef.current) fetchApplicants(selectedJobIdRef.current, { silent: true });
    };
    useEffect(() => {
        const reloadIfVisible = () => {
            if (document.visibilityState === 'visible') silentReloadRef.current();
        };
        const timer = window.setInterval(reloadIfVisible, 20000);
        window.addEventListener('focus', reloadIfVisible);
        document.addEventListener('visibilitychange', reloadIfVisible);
        return () => {
            window.clearInterval(timer);
            window.removeEventListener('focus', reloadIfVisible);
            document.removeEventListener('visibilitychange', reloadIfVisible);
        };
    }, []);

    const handleJobSelect = (jobId: string) => {
        selectedJobIdRef.current = jobId;
        setSelectedJobId(jobId);
        setSfPushResult(null);
        setSfPushError(null);
        if (jobId) {
            fetchApplicants(jobId);
        }
    };

    const handleStatusChange = async (applicantEmail: string, newStatus: string) => {
        if (!selectedJobId) return;

        setUpdatingStatus(applicantEmail);
        setMessage(null);

        try {
            const res = await authenticatedFetch(
                API_ENDPOINTS.UPDATE_APPLICANT_STATUS(selectedJobId, applicantEmail),
                {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status: newStatus })
                },
                navigate
            );

            if (!res) {
                setUpdatingStatus(null);
                return;
            }

            if (res.ok) {
                setMessage({ type: 'success', text: 'Status updated successfully!' });
                // Refresh applicants; stay on current tab (no tab switch)
                await fetchApplicants(selectedJobId);
            } else {
                const error = await res.json();
                setMessage({ type: 'error', text: error.detail || 'Failed to update status' });
            }
        } catch (err) {
            console.error('Failed to update status:', err);
            setMessage({ type: 'error', text: 'Error updating status' });
        } finally {
            setUpdatingStatus(null);
        }
    };

    const handleSendOffer = async (applicant: Applicant) => {
        if (!selectedJobId) return;
        
        setSendingOffer(true);
        setMessage(null);
        
        try {
            const payload = {
                applicantEmail: applicant.email,
                applicantName: applicant.name,
                orgEmail: userData?.email || '',
                orgName: userData?.name || '',
                job_id: selectedJobId,
                start_date: offerStartDate,
                end_date: offerEndDate || null,
                duration: offerDuration,
                annual_ctc: offerCtc,
                currency: offerCurrency,
                pay_frequency: offerPayFrequency,
                benefits: offerBenefits,
            };

            const res = await authenticatedFetch(
                API_ENDPOINTS.SEND_OFFER_LETTER_AUTO,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                },
                navigate
            );

            if (res === null) {
                setSendingOffer(false);
                return;
            }

            if (res.status === 401) {
                const newToken = await refreshAccessToken();
                if (!newToken) {
                    clearAuthAndRedirect(navigate);
                    setSendingOffer(false);
                    return;
                }
                const retryRes = await authenticatedFetch(
                    API_ENDPOINTS.SEND_OFFER_LETTER_AUTO,
                    {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload),
                    },
                    navigate
                );
                if (retryRes?.ok) {
                    setMessage({ type: 'success', text: 'Offer letter sent successfully!' });
                    setShowOfferForm(null);
                    await fetchApplicants(selectedJobId);
                } else {
                    const error = await retryRes?.json();
                    setMessage({ type: 'error', text: error?.detail || 'Failed to send offer letter' });
                }
            } else if (res.ok) {
                setMessage({ type: 'success', text: 'Offer letter sent successfully!' });
                setShowOfferForm(null);
                await fetchApplicants(selectedJobId);
            } else {
                const error = await res.json();
                setMessage({ type: 'error', text: error.detail || 'Failed to send offer letter' });
            }
        } catch (err) {
            console.error('Failed to send offer:', err);
            setMessage({ type: 'error', text: 'Error sending offer letter' });
        } finally {
            setSendingOffer(false);
        }
    };

    const handleLogout = async () => {
        const refreshToken = localStorage.getItem("refresh_token");

        if (refreshToken) {
            try {
                await fetch(API_ENDPOINTS.AUTH.LOGOUT, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ refresh_token: refreshToken })
                });
            } catch (error) {
                console.error("Logout error:", error);
            }
        }

        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
        localStorage.removeItem("user");
        navigate("/auth");
    };

    // Refresh jobs list and applicants for current job; keep dropdown and tab unchanged
    const handleRefresh = async () => {
        setRefreshing(true);
        setMessage(null);
        try {
            await fetchOngoingJobs();
            if (selectedJobId) {
                await fetchApplicants(selectedJobId);
            }
        } catch (err) {
            console.error('Refresh failed:', err);
            setMessage({ type: 'error', text: 'Failed to refresh data' });
        } finally {
            setRefreshing(false);
        }
    };

    const handlePushToSalesforce = async (jobId: string) => {
        setSfPushing(true);
        setSfPushError(null);
        setSfPushResult(null);
        try {
            const res = await authenticatedFetch(
                API_ENDPOINTS.SALESFORCE_PUSH_JOB(jobId),
                { method: 'POST' },
                navigate
            );
            if (!res) return;
            const data = await res.json();
            if (!res.ok) {
                setSfPushError(data?.detail || 'Failed to push to Salesforce');
                return;
            }
            setSfPushResult({
                jobId,
                alreadyPushed: !!data.already_pushed,
                message: data.already_pushed ? 'Data already pushed to Salesforce' : 'Job data pushed to Salesforce!',
            });
        } catch (err) {
            console.error('Salesforce push error:', err);
            setSfPushError('Error pushing to Salesforce. Please try again.');
        } finally {
            setSfPushing(false);
        }
    };

    // Close sidebar when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            const target = event.target as HTMLElement;
            if (isSidebarOpen && !target.closest('[data-sidebar-container]') && !target.closest('[data-menu-button]')) {
                setIsSidebarOpen(false);
            }
        };

        if (isSidebarOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isSidebarOpen]);

    // Fetch teams for schedule interview
    const fetchTeams = async () => {
        try {
            const res = await authenticatedFetch(
                API_ENDPOINTS.ORGANIZATION_TEAMS,
                { method: 'GET' },
                navigate
            );

            if (!res) return;

            if (res.ok) {
                const result = await res.json();
                setTeams(result.teams || []);
            }
        } catch (err) {
            console.error('Failed to fetch teams:', err);
        }
    };

    // Handle schedule interview submit
    const handleScheduleSubmit = async (email: string) => {
        const applicant = conductRounds.find(a => a.email === email);
        
        if (!applicant) {
            console.error('Applicant not found');
            return;
        }
        
        // Validation: skip location type check for AI interviews
        if (!isAIInterview && !selectedLocationType) {
            setMessage({ type: 'error', text: 'Please select interview location type (Online or Offline)' });
            return;
        }
        
        const scheduleData = {
            applicantName: applicant.name,
            applicantEmail: email,
            round: selectedRound,
            team: selectedTeam,
            orgName: userData?.name,
            orgEmail: userData?.email,
            job_id: selectedJobId,
            location_type: isAIInterview ? 'ai_online' : selectedLocationType,
            is_ai_interview: isAIInterview,
            is_final_round: !isAIInterview && isFinalRound,
            ...(isAIInterview ? {
                ai_interview_settings: {
                    ...aiSettings,
                    must_ask_questions: mustAskText.split('\n').map((q) => q.trim()).filter(Boolean).slice(0, 10),
                },
            } : {})
        };
        
        console.log('Schedule Interview Details:', scheduleData);

        if (sendingInvite) return; // already sending - ignore double clicks
        setSendingInvite(true);
        try {
            // Call backend to send interview form email
            const res = await authenticatedFetch(
                `${API_BASE_URL}/api/send-interview-form`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(scheduleData)
                },
                navigate
            );
            
            if (res && res.ok) {
                const result = await res.json();
                console.log('✅ Interview form email sent:', result);
                setScheduleFormError(null);
                if (result && result.email_sent === false) {
                    setMessage({ type: 'error', text: 'The invite was saved, but the email could not be delivered. Please check the candidate\'s email address and send it again.' });
                } else {
                    setMessage({ type: 'success', text: 'Interview scheduling form has been sent to the applicant!' });
                }
                
                // Close form and reset
                setShowScheduleForm(null);
                setSelectedRound('');
                setSelectedTeam('');
                setSelectedLocationType('');
                setIsAIInterview(false);
                
                // Refresh applicants; stay on current tab
                if (selectedJobId) {
                    await fetchApplicants(selectedJobId);
                }
            } else {
                const errorData = await res?.json().catch(() => ({}));
                const errorText = errorData?.detail || 'Failed to send interview form. Please try again.';
                setScheduleFormError(errorText);
                setMessage({ type: 'error', text: errorText });
            }
        } catch (error: any) {
            console.error('Error sending interview form:', error);
            const errorText = 'Error sending interview form. Please try again.';
            setScheduleFormError(errorText);
            setMessage({ type: 'error', text: errorText });
        } finally {
            setSendingInvite(false);
        }
    };

    // Categorize applicants into panels
    const orderedApplicants = sortByScore
        ? [...applicants].sort((a, b) => (getJdScore(b).score ?? -1) - (getJdScore(a).score ?? -1))
        : applicants;
    const decisionPending = orderedApplicants.filter(app => 
        app.status === 'applied' || app.status === 'decision_pending' || !app.status
    );
    const decisionReview = orderedApplicants.filter(app =>
        app.status === 'decision_pending_review'
    );
    const invitationSent = orderedApplicants.filter(app => 
        app.status === 'invitation_sent'
    );
    const ongoingRounds = orderedApplicants.filter(app => 
        app.status === 'processing'
    );
    const conductRounds = orderedApplicants.filter(app => 
        app.status === 'selected_for_interview'
    );
    const selected = orderedApplicants.filter(app => app.status === 'selected');
    const hrDecision = orderedApplicants.filter(app => app.status === 'hr_decision_pending' || app.status === 'on_hold');
    const rejectedList = orderedApplicants.filter(app => app.status === 'rejected');
    const offerSent = orderedApplicants.filter(app => app.status === 'offer_sent');
    const offerAccepted = orderedApplicants.filter(app => app.status === 'offer_accepted');

    const formatDate = (dateString: string) => {
        return parseServerDate(dateString).toLocaleDateString('en-IN', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'selected': return 'bg-green-100 text-green-700';
            case 'selected_for_interview': return 'bg-blue-100 text-blue-700';
            case 'rejected': return 'bg-red-100 text-red-700';
            case 'decision_pending': return 'bg-yellow-100 text-yellow-700';
            case 'decision_pending_review': return 'bg-yellow-100 text-yellow-700';
            case 'invitation_sent': return 'bg-orange-100 text-orange-700';
            case 'processing': return 'bg-blue-100 text-blue-700';
            case 'offer_sent': return 'bg-orange-100 text-orange-700';
            case 'offer_accepted': return 'bg-green-100 text-green-700';
            default: return 'bg-slate-100 text-slate-700';
        }
    };

    if (loading && ongoingJobs.length === 0) {
        return (
            <div
                style={{
                    minHeight: '100vh',
                    background: 'var(--bg)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                }}
            >
                <div style={{ textAlign: 'center' }}>
                    <div
                        style={{
                            width: 56,
                            height: 56,
                            border: '5px solid var(--accent)',
                            borderTop: '5px solid transparent',
                            borderRadius: '50%',
                            animation: 'spin 1s linear infinite',
                            margin: '0 auto 16px'
                        }}
                    />
                    <p
                        style={{
                            color: 'var(--text-muted)',
                            fontSize: 14,
                            fontWeight: 500
                        }}
                    >
                        Loading...
                    </p>
                </div>
            </div>
        );
    }

    return (
        <>
            <style>{`
                @keyframes spin {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                }
                @keyframes slideInLeft {
                    from {
                        transform: translateX(-100%);
                    }
                    to {
                        transform: translateX(0);
                    }
                }
                @keyframes fadeIn {
                    from {
                        opacity: 0;
                    }
                    to {
                        opacity: 1;
                    }
                }
            `}</style>
            <style>{MJ_CSS}</style>
            <div data-app-shell="org" className="mj-root" style={{ minHeight: '100vh', background: 'var(--bg)', paddingBottom: '80px' }}>
                {/* Header */}
                <div
                    style={{
                        position: 'sticky',
                        top: 0,
                        zIndex: 10,
                        background: 'var(--surface-glass)',
                        backdropFilter: 'blur(16px)',
                        borderBottom: '1px solid var(--border)'
                    }}
                >
                    <div
                        style={{
                            maxWidth: 1360,
                            margin: '0 auto',
                            padding: '16px 32px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 24
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                            <BrandMark size={40} className="page-brand" />
                            <div>
                                <h1
                                    style={{
                                        fontSize: 22,
                                        fontWeight: 600,
                                        color: 'var(--text)',
                                        margin: 0,
                                        lineHeight: 1.2
                                    }}
                                >
                                    Manage Jobs
                                </h1>
                                <p className="page-subtitle" style={{ fontSize: 13, color: 'var(--text-muted)', margin: '2px 0 0', lineHeight: 1.4 }}>Move candidates through each hiring stage</p>
                            </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <ThemeToggle />
                            <button
                                data-menu-button
                                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: 40,
                                    height: 40,
                                    borderRadius: 999,
                                    fontWeight: 500,
                                    color: 'var(--text)',
                                    background: menuHovered ? 'var(--accent-soft)' : 'var(--surface)',
                                    border: '1px solid var(--border)',
                                    cursor: 'pointer',
                                    boxShadow: 'var(--shadow-sm)',
                                    transition: 'background 200ms ease-out, border-color 200ms ease-out'
                                }}
                                onMouseEnter={() => setMenuHovered(true)}
                                onMouseLeave={() => setMenuHovered(false)}
                            >
                                <Menu style={{ width: 18, height: 18 }} />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Sidebar Overlay */}
                {isSidebarOpen && (
                    <div
                        onClick={() => setIsSidebarOpen(false)}
                        style={{
                            position: 'fixed',
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            background: 'rgba(15, 23, 42, 0.40)',
                            zIndex: 30,
                            animation: 'fadeIn 0.2s ease'
                        }}
                    />
                )}

                {/* Left Sidebar */}
                <div
                    data-sidebar-container
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        height: '100vh',
                        width: 260,
                        background: 'var(--surface)',
                        boxShadow: isSidebarOpen ? 'var(--shadow-lg)' : 'none',
                        zIndex: 40,
                        transform: isSidebarOpen ? 'translateX(0)' : 'translateX(-100%)',
                        transition: 'transform 0.22s ease-out',
                        display: 'flex',
                        flexDirection: 'column',
                        overflowY: 'auto'
                    }}
                >
                    {/* Sidebar Header */}
                    <div style={{
                        padding: '20px 20px 16px',
                        borderBottom: '1px solid var(--border)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        background: 'var(--surface)'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><BrandMark size={32} radius={8} /><div><p style={{ fontSize: 15, fontWeight: 600, color: 'inherit', margin: 0, lineHeight: 1.2 }}>PRISM</p><p style={{ fontSize: 13, margin: 0, opacity: 0.7 }}>by ApexNeural</p></div></div>
                        <button
                            onClick={() => setIsSidebarOpen(false)}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                width: 30,
                                height: 30,
                                borderRadius: 999,
                                border: '1px solid var(--border)',
                                background: 'var(--surface-2)',
                                cursor: 'pointer',
                                transition: 'background 0.15s ease'
                            }}
                        >
                            <X style={{ width: 16, height: 16, color: 'var(--text-muted)' }} />
                        </button>
                    </div>

                    {/* Sidebar Navigation */}
                    <div style={{
                        flex: 1,
                        padding: '12px 8px'
                    }}>
                        {[
                            {
                                label: 'Profile',
                                icon: UserCircle,
                                href: '/organization-profile'
                            },
                            {
                                label: 'Team',
                                icon: Users,
                                href: '/organization-team'
                            },
                            {
                                label: 'Post Job',
                                icon: Briefcase,
                                href: '/organization-jobpost'
                            },
                            {
                                label: 'Manage Jobs',
                                icon: FileText,
                                href: '/manage-jobs'
                            }
                        ].map((item) => {
                            const isActive = window.location.pathname === item.href;
                            return (
                                <button
                                    key={item.href}
                                    aria-current={isActive ? 'page' : undefined}
                                    onClick={() => {
                                        navigate(item.href);
                                        setIsSidebarOpen(false);
                                    }}
                                    style={{
                                        width: '100%',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'flex-start',
                                        gap: 10,
                                        padding: '10px 14px',
                                        margin: '2px 4px',
                                        borderRadius: 10,
                                        border: 'none',
                                        background: isActive ? 'var(--accent-soft)' : 'transparent',
                                        cursor: 'pointer',
                                        fontSize: 13,
                                        fontWeight: 500,
                                        letterSpacing: 0,
                                        textTransform: 'none',
                                        color: isActive ? 'var(--text)' : 'var(--text-2)',
                                        transition: 'background 200ms ease-out, color 200ms ease-out'
                                    }}
                                >
                                    <item.icon
                                        style={{
                                            width: 18,
                                            height: 18,
                                            color: isActive ? 'var(--accent-text)' : 'var(--text-muted)'
                                        }}
                                    />
                                    {item.label}
                                </button>
                            );
                        })}
                    </div>

                    {/* Sidebar Footer with Logout */}
                    <div style={{
                        padding: '12px 12px 18px',
                        borderTop: '1px solid var(--border)',
                        marginTop: 'auto'
                    }}>
                        <button
                            onClick={() => {
                                handleLogout();
                                setIsSidebarOpen(false);
                            }}
                            style={{
                                width: '100%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'flex-start',
                                gap: 10,
                                padding: '10px 14px',
                                borderRadius: 10,
                                border: 'none',
                                background: 'transparent',
                                cursor: 'pointer',
                                fontSize: 13,
                                fontWeight: 500,
                                letterSpacing: 0,
                                textTransform: 'none',
                                color: 'var(--danger-text)',
                                transition: 'background 0.15s ease'
                            }}
                        >
                            <LogOut style={{ width: 18, height: 18, color: 'var(--danger-text)' }} />
                            Logout
                        </button>
                    </div>
                </div>

            {/* Message Toast */}
            {message && (
                <div
                    style={{
                        position: 'fixed',
                        top: 72,
                        right: 24,
                        zIndex: 60,
                        animation: 'fadeIn 0.2s ease'
                    }}
                >
                    <div style={{
                        maxWidth: 360,
                        padding: '10px 12px',
                        borderRadius: 12,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        background: message.type === 'success' ? 'var(--success-soft)' : 'var(--surface-2)',
                        border: `1px solid ${message.type === 'success' ? 'var(--success-border)' : 'var(--danger-border)'}`,
                        color: message.type === 'success' ? 'var(--success-text)' : 'var(--danger-text)',
                        boxShadow: 'var(--shadow-lg)',
                        fontWeight: 500
                    }}>
                        {message.type === 'success'
                            ? <CheckCircle style={{ width: 16, height: 16, flexShrink: 0 }} />
                            : <X style={{ width: 16, height: 16, flexShrink: 0 }} />
                        }
                        <span style={{ flex: 1, fontSize: 13 }}>{message.text}</span>
                        <button
                            onClick={() => setMessage(null)}
                            style={{
                                padding: 4,
                                background: 'transparent',
                                border: 'none',
                                cursor: 'pointer',
                                borderRadius: 999,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                            }}
                        >
                            <X style={{ width: 12, height: 12 }} />
                        </button>
                    </div>
                </div>
            )}

            {/* Content: left fixed sidebar + main */}
            <div className="mj-layout" style={{ maxWidth: 1360, margin: '0 auto', padding: '24px 32px 40px', display: 'flex', gap: 24, alignItems: 'flex-start' }}>
                {/* Left sidebar - sticky, dropdown + status nav top to bottom */}
                <aside className="mj-sidebar" data-mj-toolbar="" style={{
                    width: '280px',
                    flexShrink: 0,
                    position: 'sticky',
                    top: '24px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '16px',
                    background: 'var(--surface)',
                    borderRadius: '12px',
                    boxShadow: 'var(--shadow-sm)',
                    border: '1px solid var(--border)',
                    padding: '20px',
                    alignSelf: 'flex-start'
                }}>
                    <label data-mj="label" style={{ display: 'block', fontSize: '14px', fontWeight: '600', color: 'var(--text-2)', marginBottom: '8px' }}>
                        <Briefcase style={{ width: '16px', height: '16px', display: 'inline', marginRight: '8px', verticalAlign: 'text-bottom', color: 'var(--accent-text)' }} />
                        Select Ongoing Job
                    </label>
                    <div data-mj="select" style={{ position: 'relative' }}>
                        <select
                            value={selectedJobId}
                            onChange={(e) => handleJobSelect(e.target.value)}
                            style={{
                                width: '100%',
                                padding: '12px 40px 12px 16px',
                                border: '1px solid var(--border-strong)',
                                borderRadius: '10px',
                                fontSize: '14px',
                                fontWeight: '500',
                                outline: 'none',
                                transition: 'all 0.15s ease',
                                background: 'var(--surface)',
                                appearance: 'none',
                                cursor: 'pointer',
                                color: selectedJobId ? 'var(--text)' : 'var(--text-subtle)'
                            }}
                            onFocus={(e) => {
                                e.currentTarget.style.borderColor = 'var(--accent)';
                                e.currentTarget.style.boxShadow = 'var(--focus-ring)';
                            }}
                            onBlur={(e) => {
                                e.currentTarget.style.borderColor = 'var(--border-strong)';
                                e.currentTarget.style.boxShadow = 'none';
                            }}
                        >
                            <option value="">-- Select a job to manage --</option>
                            {ongoingJobs.map((job) => (
                                <option key={job.job_id} value={job.job_id}>
                                    {job.role} - {job.location} [{job.jobStatus === 'open' ? 'Open' : 'Ongoing'}]
                                </option>
                            ))}
                        </select>
                        <ChevronDown style={{
                            position: 'absolute',
                            right: '12px',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            width: '20px',
                            height: '20px',
                            color: 'var(--text-muted)',
                            pointerEvents: 'none'
                        }} />
                    </div>
                    <button
                        data-mj="add"
                        type="button"
                        onClick={() => setShowBulkAdd(true)}
                        disabled={!selectedJobId}
                        title={selectedJobId ? 'Add resumes you received from LinkedIn, Naukri, referrals…' : 'Select a job first'}
                        style={{
                            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                            padding: '10px 16px', borderRadius: '8px', fontSize: '13px', fontWeight: 600,
                            color: '#ffffff', background: selectedJobId ? 'var(--primary)' : '#9ca3af', border: 'none',
                            cursor: selectedJobId ? 'pointer' : 'not-allowed', marginBottom: '8px'
                        }}
                    >
                        + Add Candidates
                    </button>
                    <button
                        data-mj="refresh"
                        type="button"
                        onClick={handleRefresh}
                        disabled={refreshing}
                        title="Refresh job list and applicants"
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                            padding: '10px 16px',
                            borderRadius: '8px',
                            fontSize: '13px',
                            fontWeight: '500',
                            color: 'var(--text-2)',
                            background: 'var(--surface-3)',
                            border: '1px solid var(--border)',
                            cursor: refreshing ? 'wait' : 'pointer',
                            transition: 'all 0.15s ease'
                        }}
                        onMouseEnter={(e) => {
                            if (!refreshing) e.currentTarget.style.background = 'var(--surface-4)';
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'var(--surface-3)';
                        }}
                    >
                        <RefreshCw style={{ width: '16px', height: '16px', animation: refreshing ? 'spin 1s linear infinite' : undefined }} />
                        Refresh
                    </button>
                    {/* Push to Salesforce button (UI removed as requested) */}
                    {ongoingJobs.length === 0 && (
                        <p data-mj="empty" style={{ fontSize: '13px', color: 'var(--text-muted)', margin: '4px 0 0 0', fontStyle: 'italic' }}>
                            No jobs available. Post a job from Organization Job Post to get started.
                        </p>
                    )}
                    {selectedJobId && (
                        <nav data-pipeline="" aria-label="Hiring pipeline stages" style={{ display: 'flex', flexDirection: 'column', gap: '4px', borderTop: '1px solid var(--border)', paddingTop: '16px', marginTop: '4px' }}>
                            {[
                                { tab: 'pending' as const, label: 'Decision Pending', count: decisionPending.length, Icon: Clock, activeBg: 'var(--surface-3)', activeColor: 'var(--text)', activeBorder: 'var(--accent)' },
                                { tab: 'decision_review' as const, label: 'Decision Review', count: decisionReview.length, Icon: Clock, activeBg: 'var(--surface-3)', activeColor: 'var(--text)', activeBorder: 'var(--accent)' },
                                { tab: 'conduct_rounds' as const, label: 'Conduct Rounds', count: conductRounds.length, Icon: UserCheck, activeBg: 'var(--surface-3)', activeColor: 'var(--text)', activeBorder: 'var(--accent)' },
                                { tab: 'invitation_sent' as const, label: 'Invitation Sent', count: invitationSent.length, Icon: Calendar, activeBg: 'var(--surface-3)', activeColor: 'var(--text)', activeBorder: 'var(--accent)' },
                                { tab: 'ongoing' as const, label: 'Ongoing Rounds', count: ongoingRounds.length, Icon: UserCheck, activeBg: 'var(--surface-3)', activeColor: 'var(--text)', activeBorder: 'var(--accent)' },
                                { tab: 'hr_decision' as const, label: 'HR Decision', count: hrDecision.length, Icon: Clock, activeBg: 'var(--surface-3)', activeColor: 'var(--text)', activeBorder: 'var(--accent)' },
                                { tab: 'selected' as const, label: 'Selected', count: selected.length, Icon: CheckCircle, activeBg: 'var(--surface-3)', activeColor: 'var(--text)', activeBorder: 'var(--accent)' },
                                { tab: 'offer_sent' as const, label: 'Offer Sent', count: offerSent.length, Icon: Mail, activeBg: 'var(--surface-3)', activeColor: 'var(--text)', activeBorder: 'var(--accent)' },
                                { tab: 'offer_accepted' as const, label: 'Offer Accepted', count: offerAccepted.length, Icon: CheckCircle, activeBg: 'var(--surface-3)', activeColor: 'var(--text)', activeBorder: 'var(--accent)' },
                                { tab: 'rejected' as const, label: 'Rejected', count: rejectedList.length, Icon: X, activeBg: 'var(--surface-3)', activeColor: 'var(--text)', activeBorder: 'var(--accent)' }
                            ].map(({ tab, label, count, Icon, activeBg, activeColor, activeBorder }) => {
                                const isActive = activeTab === tab;
                                return (
                                    <button
                                        key={tab}
                                        data-stage={tab}
                                        aria-current={isActive ? 'step' : undefined}
                                        type="button"
                                        onClick={() => setActiveTab(tab)}
                                        style={{
                                            width: '100%',
                                            padding: '12px 14px',
                                            fontSize: '13px',
                                            fontWeight: '600',
                                            transition: 'all 0.15s ease',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '10px',
                                            border: 'none',
                                            borderLeft: isActive ? `4px solid ${activeBorder}` : '4px solid transparent',
                                            background: isActive ? activeBg : 'transparent',
                                            color: isActive ? activeColor : 'var(--text-muted)',
                                            cursor: 'pointer',
                                            borderRadius: '8px',
                                            textAlign: 'left'
                                        }}
                                        onMouseEnter={(e) => {
                                            if (!isActive) {
                                                e.currentTarget.style.background = 'var(--surface-2)';
                                                e.currentTarget.style.color = 'var(--text-2)';
                                            }
                                        }}
                                        onMouseLeave={(e) => {
                                            if (!isActive) {
                                                e.currentTarget.style.background = 'transparent';
                                                e.currentTarget.style.color = 'var(--text-muted)';
                                            }
                                        }}
                                    >
                                        <Icon style={{ width: '16px', height: '16px', flexShrink: 0 }} />
                                        <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label} <span className="stage-count"><span className="sr-paren">(</span>{count}<span className="sr-paren">)</span></span></span>
                                    </button>
                                );
                            })}
                        </nav>
                    )}
                </aside>

                {/* Main content */}
                <main className="mj-main" style={{ flex: 1, minWidth: 0 }}>
                {selectedJobId ? (
                    <div style={{
                        background: 'var(--surface)',
                        borderRadius: '12px',
                        boxShadow: 'var(--shadow-sm)',
                        border: '1px solid var(--border)',
                        overflow: 'hidden'
                    }}>
                            <div style={{ padding: '24px' }}>
                                <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 8, margin: '-8px 0 12px', flexWrap: 'wrap' }}>
                                    <label htmlFor="mj-order" style={{ fontSize: 13, color: 'var(--text-muted)' }}>Order</label>
                                    <select
                                        id="mj-order"
                                        data-testid="mj-order"
                                        value={sortByScore ? 'score' : 'newest'}
                                        onChange={(e) => {
                                            const on = e.target.value === 'score';
                                            setSortByScore(on);
                                            try { localStorage.setItem('mj_sort_score', on ? '1' : '0'); } catch { /* ignore */ }
                                        }}
                                        style={{ width: 'auto', minWidth: 0, height: 32, padding: '0 10px', fontSize: 13, borderRadius: 8, border: '1px solid var(--border-strong)', background: 'var(--surface)', color: 'var(--text)' }}
                                    >
                                        <option value="newest">As received</option>
                                        <option value="score">Highest AI job-match score first</option>
                                    </select>
                                </div>
                                {activeTab === 'pending' && (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '600px', overflowY: 'auto' }}>
                                        {decisionPending.length === 0 ? (
                                            <div className="mj-empty" style={{ 
                                                textAlign: 'center', 
                                                padding: '40px 20px',
                                                background: 'var(--surface)',
                                                borderRadius: '12px',
                                                border: '1px solid var(--border)'
                                            }}>
                                                <Clock style={{ width: '48px', height: '48px', color: 'var(--text-subtle)', margin: '0 auto 12px' }} />
                                                <p style={{ color: 'var(--text-muted)', fontSize: '14px', fontWeight: '500', margin: 0 }}>No applicants pending decision</p>
                                            </div>
                                        ) : (
                                            decisionPending.map((applicant) => {
                                                const showDetails = expandedDetails.has(applicant.email);
                                                const showRounds = expandedRounds.has(applicant.email);
                                                return (
                                                    <div key={applicant._id} className="mj-cand" style={{ 
                                                        background: 'var(--surface)', 
                                                        border: '1px solid var(--border)', 
                                                        borderRadius: '12px', 
                                                        padding: '16px',
                                                        boxShadow: 'var(--shadow-sm)',
                                                        transition: 'all 0.15s ease',
                                                        transform: 'none'
                                                    }}
                                                    onMouseEnter={(e) => {
                                                        e.currentTarget.style.transform = 'none';
                                                        e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                                                    }}
                                                    onMouseLeave={(e) => {
                                                        e.currentTarget.style.transform = 'none';
                                                        e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                                                    }}>
                                                        {/* Name/Email on Left, Buttons on Right - SAME LINE */}
                                                        <div className="mj-cand-head" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', marginBottom: '12px' , flexWrap: 'wrap' }}>
                                                            <div className="cand-id" style={{ flex: 1, minWidth: '160px' , display: 'flex', alignItems: 'center', gap: 12 }}><span className="cand-avatar" aria-hidden="true">{initialsOf(applicant.name)}</span><div style={{ minWidth: 0, flex: 1 }}>
                                                                <h3 style={{ fontWeight: '600', color: 'var(--text)', fontSize: '15px', margin: '0 0 4px 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><CandidateName jobId={applicant.job_id || selectedJobId} email={applicant.email} name={applicant.name} source={(applicant as any).source} /><span style={{ marginLeft: 8 }}><JdScoreBadge applicant={applicant} /></span></h3>
                                                                <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{applicant.email}</p></div>
                                                            </div>
                                                            
                                                            {/* Buttons on Right */}
                                                            <div className="mj-actions" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                                                                <button className="mj-btn mj-btn--secondary"
                                                                    onClick={() => {
                                                                        const newSet = new Set(expandedDetails);
                                                                        if (newSet.has(applicant.email)) {
                                                                            newSet.delete(applicant.email);
                                                                        } else {
                                                                            newSet.add(applicant.email);
                                                                        }
                                                                        setExpandedDetails(newSet);
                                                                    }}
                                                                    style={{
                                                                        padding: '6px 12px',
                                                                        fontSize: '13px',
                                                                        color: 'var(--accent-text)',
                                                                        background: showDetails ? 'var(--accent-soft)' : 'var(--accent-soft)',
                                                                        border: `1px solid ${showDetails ? 'var(--accent-border)' : 'var(--accent-border)'}`,
                                                                        borderRadius: '6px',
                                                                        cursor: 'pointer',
                                                                        fontWeight: '500',
                                                                        transition: 'all 0.15s ease',
                                                                        whiteSpace: 'nowrap'
                                                                    }}
                                                                    onMouseEnter={(e) => e.currentTarget.style.background = 'var(--accent-soft)'}
                                                                    onMouseLeave={(e) => e.currentTarget.style.background = showDetails ? 'var(--accent-soft)' : 'var(--accent-soft)'}
                                                                >
                                                                    <ChevronDown className="mj-chev" data-open={showDetails ? 'true' : 'false'} style={{ width: 14, height: 14 }} /> Details
                                                                </button>
                                                                
                                                                {/* Status Dropdown - Small */}
                                                                <div className="mj-status" style={{ position: 'relative', minWidth: '200px' }}>
                                                                    <select
                                                                        value={applicant.status || 'decision_pending'}
                                                                        onChange={(e) => {
                                                                            const value = e.target.value;
                                                                            if (value === 'ask_for_review') {
                                                                                setSelectedApplicant(applicant);
                                                                                setShowReviewModal(applicant.email);
                                                                                return;
                                                                            }
                                                                            handleStatusChange(applicant.email, value);
                                                                        }}
                                                                        disabled={updatingStatus === applicant.email}
                                                                        style={{
                                                                            width: '100%',
                                                                            padding: '6px 12px',
                                                                            fontSize: '13px',
                                                                            border: '1px solid var(--border-strong)',
                                                                            borderRadius: '6px',
                                                                            background: 'var(--surface)',
                                                                            color: 'var(--text)',
                                                                            fontWeight: '500',
                                                                            cursor: updatingStatus === applicant.email ? 'not-allowed' : 'pointer',
                                                                            opacity: updatingStatus === applicant.email ? 0.5 : 1,
                                                                            outline: 'none',
                                                                            transition: 'all 0.15s ease',
                                                                            appearance: 'none',
                                                                            paddingRight: '32px',
                                                                            boxShadow: 'var(--shadow-xs)'
                                                                        }}
                                                                        onFocus={(e) => {
                                                                            e.currentTarget.style.borderColor = 'var(--accent)';
                                                                            e.currentTarget.style.boxShadow = 'var(--focus-ring)';
                                                                        }}
                                                                        onBlur={(e) => {
                                                                            e.currentTarget.style.borderColor = 'var(--border-strong)';
                                                                            e.currentTarget.style.boxShadow = 'var(--shadow-xs)';
                                                                        }}
                                                                    >
                                                                        <option value="decision_pending">Pending</option>
                                                                        <option value="ask_for_review">Ask for review</option>
                                                                        <option value="selected_for_interview">Interview</option>
                                                                        <option value="selected">Selected</option>
                                                                        <option value="rejected">Rejected</option>
                                                                    </select>
                                                                    <ChevronDown style={{ 
                                                                        position: 'absolute', 
                                                                        right: '10px', 
                                                                        top: '50%', 
                                                                        transform: 'translateY(-50%)',
                                                                        width: '14px', 
                                                                        height: '14px', 
                                                                        color: 'var(--text-subtle)', 
                                                                        pointerEvents: 'none' 
                                                                    }} />
                                                                    {updatingStatus === applicant.email && (
                                                                        <div style={{ 
                                                                            position: 'absolute',
                                                                            right: '36px',
                                                                            top: '50%',
                                                                            transform: 'translateY(-50%)',
                                                                            width: '12px', 
                                                                            height: '12px', 
                                                                            border: '1px solid var(--accent)', 
                                                                            borderTop: '1px solid transparent', 
                                                                            borderRadius: '50%', 
                                                                            animation: 'spin 1s linear infinite'
                                                                        }}></div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                        
                                                        {showDetails && (
                                                            <div className="mj-details" style={{
                                                                marginTop: '12px',
                                                                padding: '14px',
                                                                background: 'var(--surface-2)',
                                                                borderRadius: '10px',
                                                                border: '1px solid var(--border)',
                                                                fontSize: '13px'
                                                            }}>
                                                                {(applicant.resume_url || applicant.profile?.resume_url) && (
                                                                    <div style={{ marginBottom: '12px', padding: '10px', background: 'var(--surface)', borderRadius: '8px', border: '1px solid var(--border)' }}>
                                                                        <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                            <span style={{ fontWeight: '600', color: 'var(--text-2)' }}>Resume:</span>
                                                                            <a 
                                                                                href={getStorageUrl(applicant.resume_url || applicant.profile?.resume_url || '')} 
                                                                                target="_blank" 
                                                                                rel="noopener noreferrer" 
                                                                                style={{
                                                                                    color: 'var(--accent-text)',
                                                                                    textDecoration: 'none',
                                                                                    fontWeight: '500',
                                                                                    transition: 'all 0.15s ease'
                                                                                }}
                                                                                onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                                                                                onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                                                                            >
                                                                                View Resume
                                                                            </a>
                                                                        </p>
                                                                    </div>
                                                                )}
                                                                {(applicant.additional_details || applicant.profile?.additional_details) && (
                                                                    <div style={{
                                                                        marginBottom: '12px',
                                                                        padding: '14px',
                                                                        background: 'var(--accent-soft)',
                                                                        borderRadius: '8px',
                                                                        border: '1px solid var(--accent-border)',
                                                                        maxHeight: '350px',
                                                                        overflowY: 'auto'
                                                                    }}>
                                                                        <div className="mj-kv" style={{ fontSize: '13px', lineHeight: '1.8', color: 'var(--text-2)' }}>
                                                                            {(() => {
                                                                                const details = applicant.additional_details || applicant.profile?.additional_details || '';
                                                                                const lines = details.split('\n').filter((l: string) => l.trim());
                                                                                return lines.map((line: string, idx: number) => {
                                                                                    const trimmed = line.trim();
                                                                                    
                                                                                    // Main section headers (no colon, all caps or title case without value)
                                                                                    if (!trimmed.includes(':') || trimmed.match(/^[A-Z][a-z\s]+$/)) {
                                                                                        return (
                                                                                            <p key={idx} style={{
                                                                                                fontWeight: '600',
                                                                                                color: 'var(--accent-text)',
                                                                                                fontSize: '13px',
                                                                                                margin: idx === 0 ? '0 0 12px 0' : '16px 0 12px 0',
                                                                                                textTransform: 'none',
                                                                                                letterSpacing: 0
                                                                                            }}>
                                                                                                {trimmed}
                                                                                            </p>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    // Key-value pairs
                                                                                    const colonIndex = trimmed.indexOf(':');
                                                                                    if (colonIndex > 0) {
                                                                                        const key = trimmed.substring(0, colonIndex).trim();
                                                                                        const value = trimmed.substring(colonIndex + 1).trim();
                                                                                        
                                                                                        return (
                                                                                            <div key={idx} style={{ marginBottom: '8px', paddingLeft: '0' }}>
                                                                                                <p style={{ margin: 0 }}>
                                                                                                    <span style={{ 
                                                                                                        fontWeight: '600', 
                                                                                                        color: 'var(--accent-text)',
                                                                                                        fontSize: '13px'
                                                                                                    }}>
                                                                                                        {key}:
                                                                                                    </span>
                                                                                                    <span style={{ 
                                                                                                        color: 'var(--text-2)',
                                                                                                        fontSize: '13px',
                                                                                                        marginLeft: '6px'
                                                                                                    }}>
                                                                                                        {value}
                                                                                                    </span>
                                                                                                </p>
                                                                                            </div>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    // Regular text
                                                                                    return (
                                                                                        <p key={idx} style={{ 
                                                                                            margin: '6px 0', 
                                                                                            color: 'var(--text-muted)',
                                                                                            fontSize: '13px'
                                                                                        }}>
                                                                                            {trimmed}
                                                                                        </p>
                                                                                    );
                                                                                });
                                                                            })()}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                                {applicant.applied_at && (
                                                                    <div style={{ padding: '8px', background: 'var(--surface)', borderRadius: '8px', border: '1px solid var(--border)' }}>
                                                                        <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '13px' }}>
                                                                            <span style={{ fontWeight: '600' }}>Applied:</span> {formatDate(applicant.applied_at)}
                                                                        </p>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                        
                                                        {showRounds && applicant.previous_rounds && applicant.previous_rounds.length > 0 && (
                                                            <div className="mj-rounds" style={{
                                                                marginTop: '12px',
                                                                padding: '12px',
                                                                background: 'var(--surface-2)',
                                                                borderRadius: '10px',
                                                                border: '1px solid var(--border)'
                                                            }}>
                                                                <p style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-2)', margin: '0 0 10px 0' }}>Previous Rounds:</p>
                                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                                    {applicant.previous_rounds.map((round: any, idx: number) => (
                                                                        <div key={idx} className="mj-round" style={{
                                                                            fontSize: '13px',
                                                                            background: 'var(--surface)',
                                                                            padding: '10px',
                                                                            borderRadius: '8px',
                                                                            border: '1px solid var(--border)',
                                                                            boxShadow: 'var(--shadow-xs)'
                                                                        }}>
                                                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                                                                                <p style={{ margin: 0, color: 'var(--text)' }}>
                                                                                    <span style={{ fontWeight: '600', color: 'var(--accent-text)' }}>Round:</span> {round.round}
                                                                                </p>
                                                                                {round.type === 'ai_interview' && (
                                                                                    <span style={{ background: 'var(--success-soft)', color: 'var(--success-text)', padding: '2px 6px', borderRadius: '4px', fontSize: '13px', fontWeight: '600' }}>AI</span>
                                                                                )}
                                                                            </div>
                                                                            {round.type === 'ai_interview' ? (
                                                                                <div style={{ marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                                                                    <button className="mj-btn mj-btn--secondary"
                                                                                        onClick={async () => {
                                                                                            if (!round.feedback_id) return;
                                                                                            try {
                                                                                                const token = localStorage.getItem('access_token');
                                                                                                if (!token) return;
                                                                                                const res = await fetch(`${API_BASE_URL}/api/interview-feedback/${round.feedback_id}`, { method: 'GET', headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' } });
                                                                                                if (res?.ok) { const data = await res.json(); (window as any).openTranscriptModal(data); } else { alert('Failed to load transcript.'); }
                                                                                            } catch { alert('Error loading transcript.'); }
                                                                                        }}
                                                                                        style={{ padding: '6px 10px', background: 'var(--primary)', color: 'white', border: 'none', borderRadius: '6px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}
                                                                                    >View Transcript</button>
                                                                                    {round.recording_path && (
                                                                                        <a className="mj-btn mj-btn--secondary" href={getStorageUrl(round.recording_path)} target="_blank" rel="noopener noreferrer" style={{ padding: '8px 12px', background: 'var(--success-soft)', color: 'var(--success-text)', borderRadius: '8px', fontSize: '13px', fontWeight: '600', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>Download Recording</a>
                                                                                    )}
                                                                                </div>
                                                                            ) : (
                                                                                <>
                                                                                    {round.interviewer_name && <p style={{ margin: '4px 0', color: 'var(--text-2)' }}><span style={{ fontWeight: '600' }}>Interviewer:</span> {round.interviewer_name}</p>}
                                                                                </>
                                                                            )}
                                                                            {round.interview_date && <p style={{ margin: '4px 0', color: 'var(--text-2)' }}><span style={{ fontWeight: '600' }}>Date:</span> {round.interview_date}</p>}
                                                                            {round.interview_time && <p style={{ margin: '4px 0', color: 'var(--text-2)' }}><span style={{ fontWeight: '600' }}>Time:</span> {round.interview_time}</p>}
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                )}

                                {activeTab === 'decision_review' && (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '600px', overflowY: 'auto' }}>
                                        {decisionReview.length === 0 ? (
                                            <div className="mj-empty" style={{ 
                                                textAlign: 'center', 
                                                padding: '40px 20px',
                                                background: 'var(--surface)',
                                                borderRadius: '12px',
                                                border: '1px solid var(--border)'
                                            }}>
                                                <Clock style={{ width: '48px', height: '48px', color: 'var(--text-subtle)', margin: '0 auto 12px' }} />
                                                <p style={{ color: 'var(--text-muted)', fontSize: '14px', fontWeight: '500', margin: 0 }}>No candidates currently in decision review</p>
                                            </div>
                                        ) : (
                                            decisionReview.map((applicant) => {
                                                const showDetails = expandedDetails.has(applicant.email);
                                                return (
                                                    <div key={applicant._id} className="mj-cand" style={{ 
                                                        background: 'var(--surface)', 
                                                        border: '1px solid var(--border)', 
                                                        borderRadius: '12px', 
                                                        padding: '16px',
                                                        boxShadow: 'var(--shadow-sm)',
                                                        transition: 'all 0.15s ease',
                                                        transform: 'none'
                                                    }}>
                                                        <div className="mj-cand-head" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', marginBottom: '12px' , flexWrap: 'wrap' }}>
                                                            <div className="cand-id" style={{ flex: 1, minWidth: '160px' , display: 'flex', alignItems: 'center', gap: 12 }}><span className="cand-avatar" aria-hidden="true">{initialsOf(applicant.name)}</span><div style={{ minWidth: 0, flex: 1 }}>
                                                                <h3 style={{ fontWeight: '600', color: 'var(--text)', fontSize: '15px', margin: '0 0 4px 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><CandidateName jobId={applicant.job_id || selectedJobId} email={applicant.email} name={applicant.name} source={(applicant as any).source} /><span style={{ marginLeft: 8 }}><JdScoreBadge applicant={applicant} /></span></h3>
                                                                <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{applicant.email}</p>
                                                                {(applicant as any).review_request?.reviewer_email && (() => {
                                                                    const rv = (applicant as any).review_request;
                                                                    const answered = rv.status && rv.status !== 'pending';
                                                                    const label: Record<string, string> = { selected: 'Selected', rejected: 'Rejected', selected_for_interview: 'Move to interview' };
                                                                    return (
                                                                        <p data-testid="review-sent-to" style={{ fontSize: '13px', color: 'var(--text-2)', margin: '6px 0 0', lineHeight: 1.5 }}>
                                                                            Review sent to <strong style={{ fontWeight: 600 }}>{rv.reviewer_email}</strong>
                                                                            {rv.requested_at ? ` on ${formatDate(rv.requested_at)}` : ''}
                                                                            {' - '}
                                                                            <span style={{ color: answered ? 'var(--success-text)' : 'var(--warning-text)', fontWeight: 600 }}>
                                                                                {answered ? `Reviewer answered: ${label[rv.status] || rv.status}` : 'Waiting for reviewer'}
                                                                            </span>
                                                                        </p>
                                                                    );
                                                                })()}</div>
                                                            </div>
                                                            <div className="mj-actions" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                                                                <button className="mj-btn mj-btn--secondary"
                                                                    onClick={() => {
                                                                        const newSet = new Set(expandedDetails);
                                                                        if (newSet.has(applicant.email)) {
                                                                            newSet.delete(applicant.email);
                                                                        } else {
                                                                            newSet.add(applicant.email);
                                                                        }
                                                                        setExpandedDetails(newSet);
                                                                    }}
                                                                    style={{
                                                                        padding: '6px 12px',
                                                                        fontSize: '13px',
                                                                        color: 'var(--accent-text)',
                                                                        background: showDetails ? 'var(--accent-soft)' : 'var(--accent-soft)',
                                                                        border: `1px solid ${showDetails ? 'var(--accent-border)' : 'var(--accent-border)'}`,
                                                                        borderRadius: '6px',
                                                                        cursor: 'pointer',
                                                                        fontWeight: '500',
                                                                        transition: 'all 0.15s ease',
                                                                        whiteSpace: 'nowrap'
                                                                    }}
                                                                    onMouseEnter={(e) => e.currentTarget.style.background = 'var(--accent-soft)'}
                                                                    onMouseLeave={(e) => e.currentTarget.style.background = showDetails ? 'var(--accent-soft)' : 'var(--accent-soft)'}
                                                                >
                                                                    <ChevronDown className="mj-chev" data-open={showDetails ? 'true' : 'false'} style={{ width: 14, height: 14 }} /> Details
                                                                </button>
                                                            </div>
                                                        </div>
                                                        
                                                        {showDetails && (
                                                            <div className="mj-details" style={{
                                                                marginTop: '12px',
                                                                padding: '14px',
                                                                background: 'var(--surface-2)',
                                                                borderRadius: '10px',
                                                                border: '1px solid var(--border)',
                                                                fontSize: '13px'
                                                            }}>
                                                                {(applicant.resume_url || applicant.profile?.resume_url) && (
                                                                    <div style={{ marginBottom: '12px', padding: '10px', background: 'var(--surface)', borderRadius: '8px', border: '1px solid var(--border)' }}>
                                                                        <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                            <span style={{ fontWeight: '600', color: 'var(--text-2)' }}>Resume:</span>
                                                                            <a 
                                                                                href={getStorageUrl(applicant.resume_url || applicant.profile?.resume_url || '')} 
                                                                                target="_blank" 
                                                                                rel="noopener noreferrer" 
                                                                                style={{
                                                                                    color: 'var(--accent-text)',
                                                                                    textDecoration: 'none',
                                                                                    fontWeight: '500',
                                                                                    transition: 'all 0.15s ease'
                                                                                }}
                                                                                onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                                                                                onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                                                                            >
                                                                                View Resume
                                                                            </a>
                                                                        </p>
                                                                    </div>
                                                                )}
                                                                {(applicant.additional_details || applicant.profile?.additional_details) && (
                                                                    <div style={{
                                                                        marginBottom: '12px',
                                                                        padding: '14px',
                                                                        background: 'var(--accent-soft)',
                                                                        borderRadius: '8px',
                                                                        border: '1px solid var(--accent-border)',
                                                                        maxHeight: '350px',
                                                                        overflowY: 'auto'
                                                                    }}>
                                                                        <div className="mj-kv" style={{ fontSize: '13px', lineHeight: '1.8', color: 'var(--text-2)' }}>
                                                                            {(() => {
                                                                                const details = applicant.additional_details || applicant.profile?.additional_details || '';
                                                                                const lines = details.split('\n').filter((l: string) => l.trim());
                                                                                return lines.map((line: string, idx: number) => {
                                                                                    const trimmed = line.trim();
                                                                                    
                                                                                    // Main section headers (no colon, all caps or title case without value)
                                                                                    if (!trimmed.includes(':') || trimmed.match(/^[A-Z][a-z\s]+$/)) {
                                                                                        return (
                                                                                            <p key={idx} style={{
                                                                                                fontWeight: '600',
                                                                                                color: 'var(--accent-text)',
                                                                                                fontSize: '13px',
                                                                                                margin: idx === 0 ? '0 0 12px 0' : '16px 0 12px 0',
                                                                                                textTransform: 'none',
                                                                                                letterSpacing: 0
                                                                                            }}>
                                                                                                {trimmed}
                                                                                            </p>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    // Key-value pairs
                                                                                    const colonIndex = trimmed.indexOf(':');
                                                                                    if (colonIndex > 0) {
                                                                                        const key = trimmed.substring(0, colonIndex).trim();
                                                                                        const value = trimmed.substring(colonIndex + 1).trim();
                                                                                        
                                                                                        return (
                                                                                            <div key={idx} style={{ marginBottom: '8px', paddingLeft: '0' }}>
                                                                                                <p style={{ margin: 0 }}>
                                                                                                    <span style={{ 
                                                                                                        fontWeight: '600', 
                                                                                                        color: 'var(--accent-text)',
                                                                                                        fontSize: '13px'
                                                                                                    }}>
                                                                                                        {key}:
                                                                                                    </span>
                                                                                                    <span style={{ 
                                                                                                        color: 'var(--text-2)',
                                                                                                        fontSize: '13px',
                                                                                                        marginLeft: '6px'
                                                                                                    }}>
                                                                                                        {value}
                                                                                                    </span>
                                                                                                </p>
                                                                                            </div>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    // Regular text
                                                                                    return (
                                                                                        <p key={idx} style={{ 
                                                                                            margin: '6px 0', 
                                                                                            color: 'var(--text-muted)',
                                                                                            fontSize: '13px'
                                                                                        }}>
                                                                                            {trimmed}
                                                                                        </p>
                                                                                    );
                                                                                });
                                                                            })()}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                                {applicant.applied_at && (
                                                                    <div style={{ padding: '8px', background: 'var(--surface)', borderRadius: '8px', border: '1px solid var(--border)' }}>
                                                                        <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '13px' }}>
                                                                            <span style={{ fontWeight: '600' }}>Applied:</span> {formatDate(applicant.applied_at)}
                                                                        </p>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                )}

                                {activeTab === 'invitation_sent' && (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '600px', overflowY: 'auto' }}>
                                        {invitationSent.length === 0 ? (
                                            <p className="mj-empty" style={{ color: 'var(--text-muted)', fontSize: '14px', textAlign: 'center', padding: '32px 0' }}>No invitations sent</p>
                                        ) : (
                                            invitationSent.map((applicant) => {
                                                const showDetails = expandedDetails.has(applicant.email);
                                                const showRounds = expandedRounds.has(applicant.email);
                                                return (
                                                    <div key={applicant._id} className="mj-cand" style={{
                                                        background: 'var(--surface)',
                                                        border: '1px solid var(--border)',
                                                        borderRadius: '10px',
                                                        padding: '16px',
                                                        boxShadow: 'var(--shadow-sm)',
                                                        transition: 'all 0.2s ease-in-out',
                                                        transform: 'none'
                                                    }}
                                                    onMouseEnter={(e) => {
                                                        e.currentTarget.style.transform = 'none';
                                                        e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                                                    }}
                                                    onMouseLeave={(e) => {
                                                        e.currentTarget.style.transform = 'none';
                                                        e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                                                    }}>
                                                        <div className="mj-cand-head" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                                                            <div className="cand-id" style={{ flex: 1, minWidth: '160px' , display: 'flex', alignItems: 'center', gap: 12 }}><span className="cand-avatar" aria-hidden="true">{initialsOf(applicant.name)}</span><div style={{ minWidth: 0, flex: 1 }}>
                                                                <h3 style={{ fontWeight: '600', color: 'var(--text)', fontSize: '15px', margin: '0 0 2px 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><CandidateName jobId={applicant.job_id || selectedJobId} email={applicant.email} name={applicant.name} source={(applicant as any).source} /><span style={{ marginLeft: 8 }}><JdScoreBadge applicant={applicant} /></span></h3>
                                                                <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{applicant.email}</p></div>
                                                            </div>
                                                            <div className="mj-actions" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: '12px', flexShrink: 0 }}>
                                                                <button className="mj-btn mj-btn--secondary"
                                                                    onClick={() => {
                                                                        const newSet = new Set(expandedDetails);
                                                                        if (newSet.has(applicant.email)) {
                                                                            newSet.delete(applicant.email);
                                                                        } else {
                                                                            newSet.add(applicant.email);
                                                                        }
                                                                        setExpandedDetails(newSet);
                                                                    }}
                                                                    style={{
                                                                        padding: '6px 12px',
                                                                        fontSize: '13px',
                                                                        fontWeight: '600',
                                                                        color: '#ffffff',
                                                                        background: 'var(--primary)',
                                                                        border: 'none',
                                                                        borderRadius: '8px',
                                                                        cursor: 'pointer',
                                                                        boxShadow: 'var(--shadow-sm)',
                                                                        transition: 'all 0.15s ease',
                                                                        display: 'flex',
                                                                        alignItems: 'center',
                                                                        gap: '4px',
                                                                        minWidth: '80px',
                                                                        justifyContent: 'center'
                                                                    }}
                                                                    onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--primary-hover)'; e.currentTarget.style.boxShadow = 'var(--shadow-sm)'; }}
                                                                    onMouseLeave={(e) => { e.currentTarget.style.background = 'var(--primary)'; e.currentTarget.style.boxShadow = 'var(--shadow-sm)'; }}
                                                                >
                                                                    <ChevronDown className="mj-chev" data-open={showDetails ? 'true' : 'false'} style={{ width: 14, height: 14 }} />{showDetails ? 'Hide' : ''} Details
                                                                </button>
                                                                <button className="mj-btn mj-btn--secondary"
                                                                    onClick={() => {
                                                                        const newSet = new Set(expandedRounds);
                                                                        if (newSet.has(applicant.email)) {
                                                                            newSet.delete(applicant.email);
                                                                        } else {
                                                                            newSet.add(applicant.email);
                                                                        }
                                                                        setExpandedRounds(newSet);
                                                                    }}
                                                                    style={{
                                                                        padding: '6px 12px',
                                                                        fontSize: '13px',
                                                                        fontWeight: '600',
                                                                        color: 'var(--warning-text)',
                                                                        background: 'var(--warning-soft)',
                                                                        border: 'none',
                                                                        borderRadius: '8px',
                                                                        cursor: 'pointer',
                                                                        boxShadow: 'var(--shadow-sm)',
                                                                        transition: 'all 0.15s ease',
                                                                        whiteSpace: 'nowrap',
                                                                        display: 'flex',
                                                                        alignItems: 'center',
                                                                        gap: '4px'
                                                                    }}
                                                                    onMouseEnter={(e) => {
                                                                        e.currentTarget.style.background = '#b45309';
                                                                        e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                                                                    }}
                                                                    onMouseLeave={(e) => {
                                                                        e.currentTarget.style.background = '#d97706';
                                                                        e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                                                                    }}
                                                                >
                                                                    {showRounds ? 'Hide' : 'View'} Rounds
                                                                </button>
                                                            </div>
                                                        </div>
                                                        
                                                        {showDetails && (
                                                            <div className="mj-details" style={{
                                                                marginTop: '12px',
                                                                padding: '14px',
                                                                background: 'var(--surface-2)',
                                                                borderRadius: '10px',
                                                                border: '1px solid var(--border)',
                                                                fontSize: '13px'
                                                            }}>
                                                                {(applicant.resume_url || applicant.profile?.resume_url) && (
                                                                    <div style={{ marginBottom: '12px', padding: '10px', background: 'var(--surface)', borderRadius: '8px', border: '1px solid var(--border)' }}>
                                                                        <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                            <span style={{ fontWeight: '600', color: 'var(--text-2)' }}>Resume:</span>
                                                                            <a 
                                                                                href={getStorageUrl(applicant.resume_url || applicant.profile?.resume_url || '')} 
                                                                                target="_blank" 
                                                                                rel="noopener noreferrer" 
                                                                                style={{
                                                                                    color: 'var(--accent-text)',
                                                                                    textDecoration: 'none',
                                                                                    fontWeight: '500',
                                                                                    transition: 'all 0.15s ease'
                                                                                }}
                                                                                onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                                                                                onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                                                                            >
                                                                                View Resume
                                                                            </a>
                                                                        </p>
                                                                    </div>
                                                                )}
                                                                {(applicant.additional_details || applicant.profile?.additional_details) && (
                                                                    <div style={{
                                                                        marginBottom: '12px',
                                                                        padding: '14px',
                                                                        background: 'var(--accent-soft)',
                                                                        borderRadius: '8px',
                                                                        border: '1px solid var(--accent-border)',
                                                                        maxHeight: '350px',
                                                                        overflowY: 'auto'
                                                                    }}>
                                                                        <div className="mj-kv" style={{ fontSize: '13px', lineHeight: '1.8', color: 'var(--text-2)' }}>
                                                                            {(() => {
                                                                                const details = applicant.additional_details || applicant.profile?.additional_details || '';
                                                                                const lines = details.split('\n').filter((l: string) => l.trim());
                                                                                return lines.map((line: string, idx: number) => {
                                                                                    const trimmed = line.trim();
                                                                                    
                                                                                    if (!trimmed.includes(':') || trimmed.match(/^[A-Z][a-z\s]+$/)) {
                                                                                        return (
                                                                                            <p key={idx} style={{
                                                                                                fontWeight: '600',
                                                                                                color: 'var(--accent-text)',
                                                                                                fontSize: '13px',
                                                                                                margin: idx === 0 ? '0 0 12px 0' : '16px 0 12px 0',
                                                                                                textTransform: 'none',
                                                                                                letterSpacing: 0
                                                                                            }}>
                                                                                                {trimmed}
                                                                                            </p>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    const colonIndex = trimmed.indexOf(':');
                                                                                    if (colonIndex > 0) {
                                                                                        const key = trimmed.substring(0, colonIndex).trim();
                                                                                        const value = trimmed.substring(colonIndex + 1).trim();
                                                                                        
                                                                                        return (
                                                                                            <div key={idx} style={{ marginBottom: '8px', paddingLeft: '0' }}>
                                                                                                <p style={{ margin: 0 }}>
                                                                                                    <span style={{ 
                                                                                                        fontWeight: '600', 
                                                                                                        color: 'var(--accent-text)',
                                                                                                        fontSize: '13px'
                                                                                                    }}>
                                                                                                        {key}:
                                                                                                    </span>
                                                                                                    <span style={{ 
                                                                                                        marginLeft: '6px',
                                                                                                        color: 'var(--text-2)'
                                                                                                    }}>
                                                                                                        {value}
                                                                                                    </span>
                                                                                                </p>
                                                                                            </div>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    return (
                                                                                        <p key={idx} style={{ margin: '4px 0', color: 'var(--text-muted)' }}>
                                                                                            {trimmed}
                                                                                        </p>
                                                                                    );
                                                                                });
                                                                            })()}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                                {applicant.applied_at && (
                                                                    <div style={{ padding: '10px', background: 'var(--surface)', borderRadius: '8px', border: '1px solid var(--border)' }}>
                                                                        <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>
                                                                            <span style={{ fontWeight: '600', color: 'var(--text-2)' }}>Applied:</span> {formatDate(applicant.applied_at)}
                                                                        </p>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                        
                                                        {showRounds && (
                                                            <div className="mj-rounds" style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                                                {/* Current Invited Round */}
                                                                {applicant.ongoing_rounds && applicant.ongoing_rounds.length > 0 ? (
                                                                    <div>
                                                                        <div style={{
                                                                            padding: '12px 16px',
                                                                            background: 'var(--warning-soft)',
                                                                            borderRadius: '10px',
                                                                            marginBottom: '12px',
                                                                            border: '1px solid var(--warning-border)'
                                                                        }}>
                                                                            <p style={{ fontSize: '14px', fontWeight: '600', color: 'var(--warning-text)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                                Invitation Sent For Interview Round
                                                                            </p>
                                                                        </div>
                                                                        {applicant.ongoing_rounds.map((round: any, idx: number) => (
                                                                            <div key={idx} className="mj-round" style={{
                                                                                background: round.status === 'scheduled' 
                                                                                    ? 'var(--accent-soft)' 
                                                                                    : 'var(--warning-soft)',
                                                                                border: round.status === 'scheduled' 
                                                                                    ? '1px solid var(--accent)' 
                                                                                    : '1px solid var(--warning-border)',
                                                                                borderRadius: '12px',
                                                                                padding: '18px',
                                                                                fontSize: '13px',
                                                                                boxShadow: round.status === 'scheduled' 
                                                                                    ? 'var(--shadow-sm)' 
                                                                                    : 'none',
                                                                                marginBottom: '10px'
                                                                            }}>
                                                                                <p style={{ fontWeight: '600', color: round.status === 'scheduled' ? 'var(--accent-text)' : 'var(--warning-text)', margin: '0 0 12px 0', fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                                    {round.status === 'scheduled' ? '' : ''} <span style={{ color: round.status === 'scheduled' ? 'var(--accent-text)' : 'var(--warning-text)' }}>Interview Round:</span> {round.round}
                                                                                </p>
                                                                                {(() => {
                                                                                    const isAi = round.is_ai_interview === true || round.location_type === 'ai_online';
                                                                                    const kind = isAi
                                                                                        ? 'AI interview - the candidate takes it online with the AI interviewer'
                                                                                        : `Interview with your team (${round.location_type === 'offline' ? 'in person' : 'online'}) - the candidate picks a time slot`;
                                                                                    return (
                                                                                        <p data-testid="round-kind" style={{ margin: '-4px 0 10px 0', fontSize: '13px', color: 'var(--text-2)' }}>
                                                                                            <span style={{ display: 'inline-block', fontSize: '12px', fontWeight: 600, borderRadius: 999, padding: '2px 10px', marginRight: 8, background: isAi ? 'var(--accent-soft)' : 'var(--surface-3)', color: isAi ? 'var(--accent-text)' : 'var(--text-2)', border: '1px solid var(--border)' }}>
                                                                                                {isAi ? 'AI interview' : 'Human interview'}
                                                                                            </span>
                                                                                            {kind}
                                                                                        </p>
                                                                                    );
                                                                                })()}

                                                                                {round.team && (
                                                                                    <div style={{
                                                                                        background: 'var(--surface-glass)',
                                                                                        padding: '8px 12px',
                                                                                        borderRadius: '6px',
                                                                                        marginBottom: '8px'
                                                                                    }}>
                                                                                        <p style={{ color: 'var(--text-2)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                                                                                            <span style={{ fontWeight: '600', color: 'var(--text-muted)' }}>Team:</span> {round.team}
                                                                                        </p>
                                                                                    </div>
                                                                                )}
                                                                                
                                                                                {round.status === 'scheduled' ? (
                                                                                    <>
                                                                                        <div style={{
                                                                                            background: 'var(--surface-glass)',
                                                                                            padding: '12px',
                                                                                            borderRadius: '8px',
                                                                                            marginTop: '8px'
                                                                                        }}>
                                                                                            {round.interviewer_name && (
                                                                                                <p style={{ color: 'var(--text-2)', margin: '6px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                                                    <span style={{ fontWeight: '600', color: 'var(--accent-text)' }}>Interviewer:</span> {round.interviewer_name} ({round.interviewer_email})
                                                                                                </p>
                                                                                            )}
                                                                                            {round.interview_date && (
                                                                                                <p style={{ color: 'var(--text-2)', margin: '6px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                                                    <span style={{ fontWeight: '600', color: 'var(--accent-text)' }}>Date:</span> {round.interview_date}
                                                                                                </p>
                                                                                            )}
                                                                                            {round.interview_time && (
                                                                                                <p style={{ color: 'var(--text-2)', margin: '6px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                                                    <span style={{ fontWeight: '600', color: 'var(--accent-text)' }}>Time:</span> {round.interview_time}
                                                                                                </p>
                                                                                            )}
                                                                                            {round.location_type && (
                                                                                                <p style={{ color: 'var(--text-2)', margin: '6px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                                                    <span style={{ fontWeight: '600', color: 'var(--accent-text)' }}>Location:</span> {round.location_type === 'online' ? 'Online' : 'Offline'}
                                                                                                </p>
                                                                                            )}
                                                                                            {round.location_type === 'online' && round.meeting_link && (
                                                                                                <p style={{ color: 'var(--text-2)', margin: '6px 0' }}>
                                                                                                    <span style={{ fontWeight: '600', color: 'var(--accent-text)', display: 'block', marginBottom: '4px' }}>Meeting Link:</span>
                                                                                                    <a href={round.meeting_link} target="_blank" rel="noopener noreferrer" style={{
                                                                                                        color: 'var(--accent-text)',
                                                                                                        textDecoration: 'none',
                                                                                                        wordBreak: 'break-all',
                                                                                                        transition: 'all 0.15s ease',
                                                                                                        fontWeight: '500'
                                                                                                    }}
                                                                                                    onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                                                                                                    onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}>
                                                                                                        {round.meeting_link}
                                                                                                    </a>
                                                                                                </p>
                                                                                            )}
                                                                                            {round.location_type === 'offline' && round.location && (
                                                                                                <p style={{ color: 'var(--text-2)', margin: '6px 0', display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                                                                                                    <span style={{ fontWeight: '600', color: 'var(--accent-text)' }}>Address:</span> {round.location}
                                                                                                </p>
                                                                                            )}
                                                                                        </div>
                                                                                        <div style={{
                                                                                            marginTop: '12px',
                                                                                            padding: '10px',
                                                                                            background: 'var(--success-soft)',
                                                                                            borderRadius: '8px',
                                                                                            border: '1px solid var(--success-border)'
                                                                                        }}>
                                                                                            <p style={{ fontSize: '13px', color: 'var(--success-text)', margin: 0, fontWeight: '600' }}>
                                                                                                Interview scheduled successfully. Both parties have been notified.
                                                                                            </p>
                                                                                        </div>
                                                                                    </>
                                                                                ) : (
                                                                                    <div style={{
                                                                                        marginTop: '12px',
                                                                                        padding: '14px',
                                                                                        background: 'var(--warning-soft)',
                                                                                        borderRadius: '8px',
                                                                                        border: '1px solid var(--warning-border)',
                                                                                        textAlign: 'center'
                                                                                    }}>
                                                                                        <p style={{ fontSize: '13px', color: 'var(--warning-text)', margin: '0 0 4px 0', fontWeight: '600' }}>
                                                                                            Awaiting Candidate Response
                                                                                        </p>
                                                                                        <p style={{ fontSize: '13px', color: 'var(--warning-text)', margin: 0, fontWeight: '500' }}>
                                                                                            {(round.is_ai_interview === true || round.location_type === 'ai_online')
                                                                                                ? 'AI interview link has been emailed. Waiting for the candidate to take the AI interview.'
                                                                                                : 'Invitation email has been sent. Waiting for the candidate to select their preferred interview slot.'}
                                                                                        </p>
                                                                                    </div>
                                                                                )}
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                ) : (
                                                                    <div style={{
                                                                        padding: '20px',
                                                                        background: 'var(--surface-2)',
                                                                        border: '1px solid var(--danger-border)',
                                                                        borderRadius: '12px',
                                                                        textAlign: 'center'
                                                                    }}>
                                                                        <p style={{ fontSize: '13px', color: 'var(--danger-text)', margin: 0, fontWeight: '600' }}>
                                                                            No invitation details found for this candidate.
                                                                        </p>
                                                                        <p style={{ fontSize: '13px', color: 'var(--danger-text)', margin: '6px 0 0 0', fontWeight: '500' }}>
                                                                            This may be a data inconsistency. Please try sending the invitation again.
                                                                        </p>
                                                                    </div>
                                                                )}

                                                                {/* Previous Completed Rounds */}
                                                                {applicant.previous_rounds && applicant.previous_rounds.length > 0 && (
                                                                    <div>
                                                                        <p style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-muted)', margin: '0 0 12px 0', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                                            Previous Completed Rounds
                                                                        </p>
                                                                        {applicant.previous_rounds.map((round: any, idx: number) => (
                                                                            <div key={idx} className="mj-round" style={{
                                                                                background: 'var(--surface-2)',
                                                                                border: '1px solid var(--border)',
                                                                                borderRadius: '10px',
                                                                                padding: '14px',
                                                                                fontSize: '13px',
                                                                                boxShadow: 'var(--shadow-sm)',
                                                                                marginBottom: '8px'
                                                                            }}>
                                                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                                                                                    <p style={{ fontWeight: '600', color: 'var(--text)', margin: 0, fontSize: '13px' }}>
                                                                                        <span style={{ color: 'var(--text-muted)' }}>Round:</span> {round.round}
                                                                                    </p>
                                                                                    {round.type === 'ai_interview' && (
                                                                                        <span style={{ background: 'var(--success-soft)', color: 'var(--success-text)', padding: '4px 8px', borderRadius: '6px', fontSize: '13px', fontWeight: '600' }}>AI Interview</span>
                                                                                    )}
                                                                                </div>
                                                                                {round.type === 'ai_interview' ? (
                                                                                    <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                                                        <button className="mj-btn mj-btn--secondary" onClick={async () => { if (!round.feedback_id) return; try { const token = localStorage.getItem('access_token'); if (!token) return; const res = await fetch(`${API_BASE_URL}/api/interview-feedback/${round.feedback_id}`, { method: 'GET', headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' } }); if (res?.ok) { const data = await res.json(); (window as any).openTranscriptModal(data); } else { alert('Failed to load transcript.'); } } catch { alert('Error loading transcript.'); } }} style={{ padding: '8px 12px', background: 'var(--primary)', color: 'white', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}>View Transcript</button>
                                                                                        {round.recording_path && <a className="mj-btn mj-btn--secondary" href={getStorageUrl(round.recording_path)} target="_blank" rel="noopener noreferrer" style={{ padding: '8px 12px', background: 'var(--success-soft)', color: 'var(--success-text)', borderRadius: '8px', fontSize: '13px', fontWeight: '600', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>Download Recording</a>}
                                                                                    </div>
                                                                                ) : (
                                                                                    round.interviewer_name && <p style={{ color: 'var(--text-2)', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Interviewer:</span> {round.interviewer_name}</p>
                                                                                )}
                                                                                {round.interview_date && <p style={{ color: 'var(--text-2)', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Date:</span> {round.interview_date}</p>}
                                                                                {round.interview_time && <p style={{ color: 'var(--text-2)', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Time:</span> {round.interview_time}</p>}
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                )}

                                {activeTab === 'conduct_rounds' && (
                                    <div className="space-y-4 max-h-[600px] overflow-y-auto">
                                        {conductRounds.length === 0 ? (
                                            <p className="mj-empty">No applicants selected for interview</p>
                                        ) : (
                                            conductRounds.map((applicant) => (
                                                <ApplicantCard
                                                    key={applicant._id}
                                                    applicant={applicant}
                                                    onStatusChange={handleStatusChange}
                                                    updatingStatus={updatingStatus === applicant.email}
                                                    formatDate={formatDate}
                                                    getStatusColor={getStatusColor}
                                                    viewMode="conduct"
                                                    teams={teams}
                                                    showScheduleForm={showScheduleForm === applicant.email}
                                                    onOpenScheduleForm={(email) => {
                                                        setShowScheduleForm(email);
                                                        setScheduleFormError(null);
                                                        setSelectedRound('');
                                                        setSelectedTeam('');
                                                        fetchTeams();
                                                    }}
                                                    onCloseScheduleForm={() => {
                                                        setShowScheduleForm(null);
                                                        setScheduleFormError(null);
                                                        setSelectedRound('');
                                                        setSelectedTeam('');
                                                        setSelectedLocationType('');
                                                        setIsAIInterview(false);
                                                    }}
                                                    selectedRound={selectedRound}
                                                    selectedTeam={selectedTeam}
                                                    selectedLocationType={selectedLocationType}
                                                    onRoundChange={setSelectedRound}
                                                    onTeamChange={setSelectedTeam}
                                                    onLocationTypeChange={setSelectedLocationType}
                                                    onSubmitSchedule={handleScheduleSubmit}
                                                />
                                            ))
                                        )}
                                    </div>
                                )}

                                {activeTab === 'ongoing' && (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '600px', overflowY: 'auto' }}>
                                        {ongoingRounds.length === 0 ? (
                                            <p className="mj-empty" style={{ color: 'var(--text-muted)', fontSize: '14px', textAlign: 'center', padding: '32px 0' }}>No applicants in ongoing rounds</p>
                                        ) : (
                                            ongoingRounds.map((applicant) => {
                                                const showDetails = expandedDetails.has(applicant.email);
                                                const showRounds = expandedRounds.has(applicant.email);
                                                return (
                                                    <div key={applicant._id} className="mj-cand" style={{
                                                        background: 'var(--surface)',
                                                        border: '1px solid var(--border)',
                                                        borderRadius: '10px',
                                                        padding: '16px',
                                                        boxShadow: 'var(--shadow-sm)',
                                                        transition: 'all 0.2s ease-in-out',
                                                        transform: 'none'
                                                    }}
                                                    onMouseEnter={(e) => {
                                                        e.currentTarget.style.transform = 'none';
                                                        e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                                                    }}
                                                    onMouseLeave={(e) => {
                                                        e.currentTarget.style.transform = 'none';
                                                        e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                                                    }}>
                                                        <div className="mj-cand-head" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                                                            <div className="cand-id" style={{ flex: 1, minWidth: '160px' , display: 'flex', alignItems: 'center', gap: 12 }}><span className="cand-avatar" aria-hidden="true">{initialsOf(applicant.name)}</span><div style={{ minWidth: 0, flex: 1 }}>
                                                                <h3 style={{ fontWeight: '600', color: 'var(--text)', fontSize: '15px', margin: '0 0 2px 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><CandidateName jobId={applicant.job_id || selectedJobId} email={applicant.email} name={applicant.name} source={(applicant as any).source} /><span style={{ marginLeft: 8 }}><JdScoreBadge applicant={applicant} /></span></h3>
                                                                <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{applicant.email}</p></div>
                                                            </div>
                                                            <div className="mj-actions" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: '12px', flexShrink: 0 }}>
                                                                <button className="mj-btn mj-btn--secondary"
                                                                    onClick={() => {
                                                                        const newSet = new Set(expandedDetails);
                                                                        if (newSet.has(applicant.email)) {
                                                                            newSet.delete(applicant.email);
                                                                        } else {
                                                                            newSet.add(applicant.email);
                                                                        }
                                                                        setExpandedDetails(newSet);
                                                                    }}
                                                                    style={{
                                                                        padding: '6px 12px',
                                                                        fontSize: '13px',
                                                                        fontWeight: '600',
                                                                        color: '#ffffff',
                                                                        background: 'var(--primary)',
                                                                        border: 'none',
                                                                        borderRadius: '8px',
                                                                        cursor: 'pointer',
                                                                        boxShadow: 'var(--shadow-sm)',
                                                                        transition: 'all 0.15s ease',
                                                                        display: 'flex',
                                                                        alignItems: 'center',
                                                                        gap: '4px',
                                                                        minWidth: '80px',
                                                                        justifyContent: 'center'
                                                                    }}
                                                                    onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--primary-hover)'; e.currentTarget.style.boxShadow = 'var(--shadow-sm)'; }}
                                                                    onMouseLeave={(e) => { e.currentTarget.style.background = 'var(--primary)'; e.currentTarget.style.boxShadow = 'var(--shadow-sm)'; }}
                                                                >
                                                                    <ChevronDown className="mj-chev" data-open={showDetails ? 'true' : 'false'} style={{ width: 14, height: 14 }} />{showDetails ? 'Hide' : ''} Details
                                                                </button>
                                                                {(applicant.previous_rounds && applicant.previous_rounds.length > 0) && (
                                                                    <button className="mj-btn mj-btn--secondary"
                                                                        onClick={() => {
                                                                            const newSet = new Set(expandedRounds);
                                                                            if (newSet.has(applicant.email)) {
                                                                                newSet.delete(applicant.email);
                                                                            } else {
                                                                                newSet.add(applicant.email);
                                                                            }
                                                                            setExpandedRounds(newSet);
                                                                        }}
                                                                        style={{
                                                                            padding: '6px 12px',
                                                                            fontSize: '13px',
                                                                            fontWeight: '600',
                                                                            color: 'var(--text-2)',
                                                                            background: 'var(--surface)',
                                                                            border: '1px solid var(--border)',
                                                                            borderRadius: '8px',
                                                                            cursor: 'pointer',
                                                                            transition: 'all 0.15s ease',
                                                                            whiteSpace: 'nowrap'
                                                                        }}
                                                                        onMouseEnter={(e) => e.currentTarget.style.background = 'var(--surface-3)'}
                                                                        onMouseLeave={(e) => e.currentTarget.style.background = 'var(--surface)'}
                                                                    >
                                                                        Rounds
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                        
                                                        {showDetails && (
                                                            <div className="mj-details" style={{
                                                                marginTop: '12px',
                                                                padding: '14px',
                                                                background: 'var(--surface-2)',
                                                                borderRadius: '10px',
                                                                border: '1px solid var(--border)',
                                                                fontSize: '13px'
                                                            }}>
                                                                {(applicant.resume_url || applicant.profile?.resume_url) && (
                                                                    <div style={{ marginBottom: '12px', padding: '10px', background: 'var(--surface)', borderRadius: '8px', border: '1px solid var(--border)' }}>
                                                                        <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                            <span style={{ fontWeight: '600', color: 'var(--text-2)' }}>Resume:</span>
                                                                            <a 
                                                                                href={getStorageUrl(applicant.resume_url || applicant.profile?.resume_url || '')} 
                                                                                target="_blank" 
                                                                                rel="noopener noreferrer" 
                                                                                style={{
                                                                                    color: 'var(--accent-text)',
                                                                                    textDecoration: 'none',
                                                                                    fontWeight: '500',
                                                                                    transition: 'all 0.15s ease'
                                                                                }}
                                                                                onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                                                                                onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                                                                            >
                                                                                View Resume
                                                                            </a>
                                                                        </p>
                                                                    </div>
                                                                )}
                                                                {(applicant.additional_details || applicant.profile?.additional_details) && (
                                                                    <div style={{
                                                                        marginBottom: '12px',
                                                                        padding: '14px',
                                                                        background: 'var(--accent-soft)',
                                                                        borderRadius: '8px',
                                                                        border: '1px solid var(--accent-border)',
                                                                        maxHeight: '350px',
                                                                        overflowY: 'auto'
                                                                    }}>
                                                                        <div className="mj-kv" style={{ fontSize: '13px', lineHeight: '1.8', color: 'var(--text-2)' }}>
                                                                            {(() => {
                                                                                const details = applicant.additional_details || applicant.profile?.additional_details || '';
                                                                                const lines = details.split('\n').filter((l: string) => l.trim());
                                                                                return lines.map((line: string, idx: number) => {
                                                                                    const trimmed = line.trim();
                                                                                    
                                                                                    if (!trimmed.includes(':') || trimmed.match(/^[A-Z][a-z\s]+$/)) {
                                                                                        return (
                                                                                            <p key={idx} style={{
                                                                                                fontWeight: '600',
                                                                                                color: 'var(--accent-text)',
                                                                                                fontSize: '13px',
                                                                                                margin: idx === 0 ? '0 0 12px 0' : '16px 0 12px 0',
                                                                                                textTransform: 'none',
                                                                                                letterSpacing: 0
                                                                                            }}>
                                                                                                {trimmed}
                                                                                            </p>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    const colonIndex = trimmed.indexOf(':');
                                                                                    if (colonIndex > 0) {
                                                                                        const key = trimmed.substring(0, colonIndex).trim();
                                                                                        const value = trimmed.substring(colonIndex + 1).trim();
                                                                                        
                                                                                        return (
                                                                                            <div key={idx} style={{ marginBottom: '8px', paddingLeft: '0' }}>
                                                                                                <p style={{ margin: 0 }}>
                                                                                                    <span style={{ 
                                                                                                        fontWeight: '600', 
                                                                                                        color: 'var(--accent-text)',
                                                                                                        fontSize: '13px'
                                                                                                    }}>
                                                                                                        {key}:
                                                                                                    </span>
                                                                                                    <span style={{ 
                                                                                                        marginLeft: '6px',
                                                                                                        color: 'var(--text-2)'
                                                                                                    }}>
                                                                                                        {value}
                                                                                                    </span>
                                                                                                </p>
                                                                                            </div>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    return (
                                                                                        <p key={idx} style={{ margin: '4px 0', color: 'var(--text-muted)' }}>
                                                                                            {trimmed}
                                                                                        </p>
                                                                                    );
                                                                                });
                                                                            })()}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                                {applicant.applied_at && (
                                                                    <div style={{ padding: '10px', background: 'var(--surface)', borderRadius: '8px', border: '1px solid var(--border)' }}>
                                                                        <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>
                                                                            <span style={{ fontWeight: '600', color: 'var(--text-2)' }}>Applied:</span> {formatDate(applicant.applied_at)}
                                                                        </p>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                        
                                                        {showRounds && (
                                                            <div className="mj-rounds" style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                                                {/* Show Ongoing Rounds */}
                                                                {applicant.ongoing_rounds && applicant.ongoing_rounds.length > 0 && (
                                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                                                        <p style={{ fontSize: '13px', fontWeight: '600', color: 'var(--accent-text)', margin: 0 }}>Ongoing Rounds:</p>
                                                                        {applicant.ongoing_rounds.map((round: any, idx: number) => {
                                                                            const roundDateTime = new Date(`${round.interview_date} ${round.interview_time}`);
                                                                            const now = new Date();
                                                                            const daysDiff = Math.floor((roundDateTime.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                                                                            const isToday = daysDiff === 0 && roundDateTime.toDateString() === now.toDateString();
                                                                            const isPast = roundDateTime < now;
                                                                            
                                                                            let statusBadge = { text: 'Scheduled', color: 'var(--accent-text)', bg: 'var(--accent-soft)' };
                                                                            if (isToday) {
                                                                                statusBadge = { text: 'Today', color: 'var(--danger-text)', bg: 'var(--danger-soft)' };
                                                                            } else if (isPast && round.status !== 'completed') {
                                                                                statusBadge = { text: 'Pending Feedback', color: 'var(--warning-text)', bg: 'var(--warning-soft)' };
                                                                            } else if (round.status === 'completed' || round.scores) {
                                                                                statusBadge = { text: 'Completed', color: 'var(--success-text)', bg: 'var(--success-soft)' };
                                                                            } else if (daysDiff === 1) {
                                                                                statusBadge = { text: 'Tomorrow', color: 'var(--accent-text)', bg: 'var(--accent-soft)' };
                                                                            }
                                                                            
                                                                            return (
                                                                                <div key={idx} className="mj-round" style={{
                                                                                    background: round.scores || round.status === 'completed' 
                                                                                        ? 'var(--success-soft)' 
                                                                                        : isToday 
                                                                                        ? 'var(--surface-2)'
                                                                                        : 'var(--accent-soft)',
                                                                                    border: round.scores || round.status === 'completed'
                                                                                        ? '1px solid var(--success-border)'
                                                                                        : isToday
                                                                                        ? '1px solid var(--danger-border)'
                                                                                        : '1px solid var(--accent-border)',
                                                                                    borderRadius: '10px',
                                                                                    padding: '14px',
                                                                                    fontSize: '13px',
                                                                                    boxShadow: 'var(--shadow-sm)',
                                                                                    position: 'relative'
                                                                                }}>
                                                                                    <div style={{
                                                                                        position: 'absolute',
                                                                                        top: '10px',
                                                                                        right: '10px',
                                                                                        padding: '4px 10px',
                                                                                        borderRadius: '12px',
                                                                                        fontSize: '13px',
                                                                                        fontWeight: '600',
                                                                                        color: statusBadge.color,
                                                                                        background: statusBadge.bg,
                                                                                        border: "1px solid var(--border)"
                                                                                    }}>
                                                                                        {statusBadge.text}
                                                                                    </div>
                                                                                    
                                                                                    <p style={{ fontWeight: '600', color: 'var(--text)', margin: '0 0 6px 0', paddingRight: '120px' }}>
                                                                                        <span style={{ color: 'var(--accent-text)' }}>Round:</span> {round.round}
                                                                                    </p>
                                                                                    <p style={{ color: 'var(--text-2)', margin: '4px 0' }}>
                                                                                        <span style={{ fontWeight: '600' }}>Interviewer:</span> {round.interviewer_name} ({round.interviewer_email})
                                                                                    </p>
                                                                                    <p style={{ color: 'var(--text-2)', margin: '4px 0' }}>
                                                                                        <span style={{ fontWeight: '600' }}>Date:</span> {round.interview_date}
                                                                                    </p>
                                                                                    <p style={{ color: 'var(--text-2)', margin: '4px 0' }}>
                                                                                        <span style={{ fontWeight: '600' }}>Time:</span> {round.interview_time}
                                                                                    </p>
                                                                                    {round.location_type && (
                                                                                        <p style={{ color: 'var(--text-2)', margin: '4px 0' }}>
                                                                                            <span style={{ fontWeight: '600' }}>Location:</span> {round.location_type === 'online' ? 'Online' : 'Offline'}
                                                                                        </p>
                                                                                    )}
                                                                                    {round.meeting_link && (
                                                                                        <p style={{ color: 'var(--text-2)', margin: '4px 0' }}>
                                                                                            <span style={{ fontWeight: '600' }}>Meeting:</span>{' '}
                                                                                            <a href={round.meeting_link} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-text)', textDecoration: 'underline' }}>
                                                                                                {round.meeting_link}
                                                                                            </a>
                                                                                        </p>
                                                                                    )}
                                                                                    {round.location && (
                                                                                        <p style={{ color: 'var(--text-2)', margin: '4px 0' }}>
                                                                                            <span style={{ fontWeight: '600' }}>Address:</span> {round.location}
                                                                                        </p>
                                                                                    )}
                                                                                    
                                                                                    {round.scores && (
                                                                                        <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--success-border)' }}>
                                                                                            <p style={{ fontWeight: '600', color: 'var(--success-text)', margin: '0 0 8px 0', fontSize: '13px' }}>Interview Scores:</p>
                                                                                            <ScoreBars scores={round.scores} />
                                                                                            {round.comments && (
                                                                                                <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--success-border)' }}>
                                                                                                    <p style={{ fontWeight: '600', color: 'var(--success-text)', margin: '0 0 8px 0', fontSize: '13px' }}>Comments:</p>
                                                                                                    <p style={{ 
                                                                                                        color: 'var(--text-2)', 
                                                                                                        margin: 0, 
                                                                                                        fontSize: '13px',
                                                                                                        lineHeight: '1.5',
                                                                                                        padding: '8px 12px',
                                                                                                        background: 'var(--success-soft)',
                                                                                                        borderRadius: '6px',
                                                                                                        whiteSpace: 'pre-wrap',
                                                                                                        wordBreak: 'break-word'
                                                                                                    }}>
                                                                                                        {round.comments}
                                                                                                    </p>
                                                                                                </div>
                                                                                            )}
                                                                                            {(() => {
                                                                                                const scores = Object.values(round.scores) as number[];
                                                                                                const avg = (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1);
                                                                                                return (
                                                                                                    <p className="mj-avg" style={{ 
                                                                                                        marginTop: '8px', 
                                                                                                        padding: '6px 10px',
                                                                                                        background: 'var(--success-soft)',
                                                                                                        borderRadius: '6px',
                                                                                                        color: 'var(--success-text)', 
                                                                                                        fontWeight: '600',
                                                                                                        fontSize: '13px',
                                                                                                        margin: '8px 0 0 0'
                                                                                                    }}>
                                                                                                        Average Score: {avg}/5
                                                                                                    </p>
                                                                                                );
                                                                                            })()}
                                                                                        </div>
                                                                                    )}
                                                                                    
                                                                                    {round.interview_outcome && (
                                                                                        <p style={{ 
                                                                                            marginTop: '8px', 
                                                                                            padding: '6px 10px',
                                                                                            background: round.interview_outcome === 'selected' || round.interview_outcome === 'proceed'
                                                                                                ? 'var(--success-soft)' 
                                                                                                : 'var(--danger-soft)',
                                                                                            borderRadius: '6px',
                                                                                            color: round.interview_outcome === 'selected' || round.interview_outcome === 'proceed'
                                                                                                ? 'var(--success-text)' 
                                                                                                : 'var(--danger-text)',
                                                                                            fontWeight: '600',
                                                                                            fontSize: '13px',
                                                                                            margin: '8px 0 0 0'
                                                                                        }}>
                                                                                            <span style={{ fontWeight: '600' }}>Outcome:</span> {round.interview_outcome.toUpperCase()}
                                                                                        </p>
                                                                                    )}
                                                                                    
                                                                                    {round.candidate_attended && (
                                                                                        <p style={{ color: 'var(--text-2)', margin: '8px 0 0 0', fontSize: '13px' }}>
                                                                                            <span style={{ fontWeight: '600' }}>Attended:</span> {round.candidate_attended}
                                                                                        </p>
                                                                                    )}
                                                                                </div>
                                                                            );
                                                                        })}
                                                                    </div>
                                                                )}
                                                                
                                                                {/* Show Previous Rounds */}
                                                                {applicant.previous_rounds && applicant.previous_rounds.length > 0 && (
                                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                                                        <p style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-muted)', margin: 0 }}>Previous Rounds:</p>
                                                                        {applicant.previous_rounds.map((round: any, idx: number) => (
                                                                            <div key={idx} className="mj-round" style={{
                                                                                background: 'var(--surface-2)',
                                                                                border: '1px solid var(--border)',
                                                                                borderRadius: '10px',
                                                                                padding: '14px',
                                                                                fontSize: '13px',
                                                                                boxShadow: 'var(--shadow-sm)'
                                                                            }}>
                                                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                                                                    <p style={{ fontWeight: '600', color: 'var(--text)', margin: 0 }}>
                                                                                        <span style={{ color: 'var(--text-muted)' }}>Round:</span> {round.round}
                                                                                    </p>
                                                                                    {round.type === 'ai_interview' && (
                                                                                        <span style={{ background: 'var(--success-soft)', color: 'var(--success-text)', padding: '4px 8px', borderRadius: '6px', fontSize: '13px', fontWeight: '600' }}>AI Interview</span>
                                                                                    )}
                                                                                </div>
                                                                                {round.type === 'ai_interview' ? (
                                                                                    <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                                                        <button className="mj-btn mj-btn--secondary" onClick={async () => { if (!round.feedback_id) return; try { const token = localStorage.getItem('access_token'); if (!token) return; const res = await fetch(`${API_BASE_URL}/api/interview-feedback/${round.feedback_id}`, { method: 'GET', headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' } }); if (res?.ok) { const data = await res.json(); (window as any).openTranscriptModal(data); } else { alert('Failed to load transcript.'); } } catch { alert('Error loading transcript.'); } }} style={{ padding: '8px 12px', background: 'var(--primary)', color: 'white', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}>View Transcript</button>
                                                                                        {round.recording_path && <a className="mj-btn mj-btn--secondary" href={getStorageUrl(round.recording_path)} target="_blank" rel="noopener noreferrer" style={{ padding: '8px 12px', background: 'var(--success-soft)', color: 'var(--success-text)', borderRadius: '8px', fontSize: '13px', fontWeight: '600', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>Download Recording</a>}
                                                                                    </div>
                                                                                ) : (
                                                                                    round.interviewer_name && <p style={{ color: 'var(--text-2)', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Interviewer:</span> {round.interviewer_name} ({round.interviewer_email})</p>
                                                                                )}
                                                                                {round.interview_date && <p style={{ color: 'var(--text-2)', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Date:</span> {round.interview_date}</p>}
                                                                                {round.interview_time && <p style={{ color: 'var(--text-2)', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Time:</span> {round.interview_time}</p>}
                                                                                {(!round.type || round.type !== 'ai_interview') && (
                                                                                    <>
                                                                                        {round.candidate_attended && <p style={{ color: 'var(--text-2)', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Attended:</span> {round.candidate_attended}</p>}
                                                                                        {round.interview_outcome && <p style={{ color: 'var(--text-2)', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Outcome:</span> {round.interview_outcome}</p>}
                                                                                    </>
                                                                                )}
                                                                                {round.scores && (
                                                                                    <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border-strong)' }}>
                                                                                        <p style={{ fontWeight: '600', color: 'var(--text)', margin: '0 0 8px 0', fontSize: '13px' }}>Scores:</p>
                                                                                        <ScoreBars scores={round.scores} />
                                                                                        {round.comments && (
                                                                                            <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border-strong)' }}>
                                                                                                <p style={{ fontWeight: '600', color: 'var(--text)', margin: '0 0 8px 0', fontSize: '13px' }}>Comments:</p>
                                                                                                <p style={{ 
                                                                                                    color: 'var(--text-2)', 
                                                                                                    margin: 0, 
                                                                                                    fontSize: '13px',
                                                                                                    lineHeight: '1.5',
                                                                                                    padding: '8px 12px',
                                                                                                    background: 'var(--surface-2)',
                                                                                                    borderRadius: '6px',
                                                                                                    whiteSpace: 'pre-wrap',
                                                                                                    wordBreak: 'break-word'
                                                                                                }}>
                                                                                                    {round.comments}
                                                                                                </p>
                                                                                            </div>
                                                                                        )}
                                                                                        {(() => {
                                                                                            const scores = Object.values(round.scores) as number[];
                                                                                            const avg = (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1);
                                                                                            return (
                                                                                                <p className="mj-avg" style={{ 
                                                                                                    marginTop: '8px', 
                                                                                                    padding: '6px 10px',
                                                                                                    background: 'var(--surface-3)',
                                                                                                    borderRadius: '6px',
                                                                                                    color: 'var(--text-2)', 
                                                                                                    fontWeight: '600',
                                                                                                    fontSize: '13px',
                                                                                                    margin: '8px 0 0 0'
                                                                                                }}>
                                                                                                    Average Score: {avg}/5
                                                                                                </p>
                                                                                            );
                                                                                        })()}
                                                                                    </div>
                                                                                )}
                                                                                {round.reason && (
                                                                                    <p style={{ color: 'var(--text-2)', margin: '8px 0 0 0', fontSize: '13px', fontStyle: 'italic' }}>
                                                                                        <span style={{ fontWeight: '600' }}>Reason:</span> {round.reason}
                                                                                    </p>
                                                                                )}
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                )}

                                {activeTab === 'hr_decision' && (
                                    <div data-testid="hr-decision-panel">
                                        <p className="mj-panel-intro" style={{ fontSize: '13px', color: 'var(--text-2)', margin: '0 0 12px' }}>
                                            These candidates finished their <strong>final round</strong>. Review the interviewers' feedback and make the final decision.
                                        </p>
                                        {hrDecision.length === 0 ? (
                                            <p className="mj-empty" style={{ color: 'var(--text-muted)', fontSize: '14px', textAlign: 'center', padding: '32px 0' }}>No candidates waiting for an HR decision</p>
                                        ) : hrDecision.map((applicant) => (
                                            <div key={applicant._id} data-testid="hr-decision-card" className="mj-hr-card" data-hold={applicant.status === 'on_hold' ? 'true' : 'false'} style={{ border: '1px solid var(--border)', borderRadius: '10px', padding: '0', marginBottom: '12px', background: 'var(--surface)', overflow: 'hidden' }}>
                                                <div className="mj-hr-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                                    <span style={{ fontSize: '13px', fontWeight: 600, borderRadius: 999, padding: '3px 10px', background: applicant.status === 'on_hold' ? 'var(--warning-soft)' : 'var(--accent-soft)', color: applicant.status === 'on_hold' ? 'var(--warning-text)' : 'var(--accent-text)' }}>
                                                        {applicant.status === 'on_hold' ? 'On hold' : 'HR decision pending'}
                                                    </span>
                                                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                                        <button className="mj-btn mj-btn--primary" type="button" disabled={updatingStatus === applicant.email} onClick={() => handleStatusChange(applicant.email, 'selected')}
                                                            style={{ padding: '8px 14px', borderRadius: '8px', border: 'none', background: 'var(--primary)', color: '#fff', fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}>Selected</button>
                                                        {applicant.status !== 'on_hold' && (
                                                            <button className="mj-btn mj-btn--secondary" type="button" disabled={updatingStatus === applicant.email} onClick={() => handleStatusChange(applicant.email, 'on_hold')}
                                                                style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid var(--warning-border)', background: 'var(--warning-soft)', color: 'var(--warning-text)', fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}>On hold</button>
                                                        )}
                                                        <button className="mj-btn mj-btn--danger" type="button" disabled={updatingStatus === applicant.email} onClick={() => { if (window.confirm(`Reject ${applicant.name}? They will get a polite rejection email.`)) handleStatusChange(applicant.email, 'rejected'); }}
                                                            style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid var(--danger-border)', background: 'var(--surface)', color: 'var(--danger-text)', fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}>Rejected</button>
                                                    </div>
                                                </div>
                                                <ApplicantCard
                                                    applicant={applicant}
                                                    onStatusChange={handleStatusChange}
                                                    updatingStatus={updatingStatus === applicant.email}
                                                    formatDate={formatDate}
                                                    getStatusColor={getStatusColor}
                                                    viewMode="view_only"
                                                />
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {activeTab === 'rejected' && (
                                    <div data-testid="rejected-panel" className="mj-rejected">
                                        {rejectedList.length === 0 ? (
                                            <p className="mj-empty" style={{ color: 'var(--text-muted)', fontSize: '14px', textAlign: 'center', padding: '32px 0' }}>No rejected candidates</p>
                                        ) : rejectedList.map((applicant) => (
                                            <div key={applicant._id} style={{ marginBottom: '12px' }}>
                                                <ApplicantCard
                                                    applicant={applicant}
                                                    onStatusChange={handleStatusChange}
                                                    updatingStatus={updatingStatus === applicant.email}
                                                    formatDate={formatDate}
                                                    getStatusColor={getStatusColor}
                                                    viewMode="view_only"
                                                />
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {activeTab === 'selected' && (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '600px', overflowY: 'auto' }}>
                                        {selected.length === 0 ? (
                                            <p className="mj-empty" style={{ color: 'var(--text-muted)', fontSize: '14px', textAlign: 'center', padding: '32px 0' }}>No selected applicants yet</p>
                                        ) : (
                                            selected.map((applicant) => {
                                                const showDetails = expandedDetails.has(applicant.email);
                                                const showRounds = expandedRounds.has(applicant.email);
                                                return (
                                                    <div key={applicant._id} className="mj-cand" style={{
                                                        background: 'var(--surface)',
                                                        border: '1px solid var(--border)',
                                                        borderRadius: '10px',
                                                        padding: '16px',
                                                        boxShadow: 'var(--shadow-sm)',
                                                        transition: 'all 0.2s ease-in-out',
                                                        transform: 'none'
                                                    }}
                                                    onMouseEnter={(e) => {
                                                        e.currentTarget.style.transform = 'none';
                                                        e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                                                    }}
                                                    onMouseLeave={(e) => {
                                                        e.currentTarget.style.transform = 'none';
                                                        e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                                                    }}>
                                                        <div className="mj-cand-head" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                                                            <div className="cand-id" style={{ flex: 1, minWidth: '160px' , display: 'flex', alignItems: 'center', gap: 12 }}><span className="cand-avatar" aria-hidden="true">{initialsOf(applicant.name)}</span><div style={{ minWidth: 0, flex: 1 }}>
                                                                <h3 style={{ fontWeight: '600', color: 'var(--text)', fontSize: '15px', margin: '0 0 2px 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><CandidateName jobId={applicant.job_id || selectedJobId} email={applicant.email} name={applicant.name} source={(applicant as any).source} /><span style={{ marginLeft: 8 }}><JdScoreBadge applicant={applicant} /></span></h3>
                                                                <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{applicant.email}</p></div>
                                                            </div>
                                                            <div className="mj-actions" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: '12px', flexShrink: 0 }}>
                                                                <button className="mj-btn mj-btn--secondary"
                                                                    onClick={() => {
                                                                        const newSet = new Set(expandedDetails);
                                                                        if (newSet.has(applicant.email)) {
                                                                            newSet.delete(applicant.email);
                                                                        } else {
                                                                            newSet.add(applicant.email);
                                                                        }
                                                                        setExpandedDetails(newSet);
                                                                    }}
                                                                    style={{
                                                                        padding: '6px 12px',
                                                                        fontSize: '13px',
                                                                        fontWeight: '600',
                                                                        color: 'var(--success-text)',
                                                                        background: 'var(--success-soft)',
                                                                        border: 'none',
                                                                        borderRadius: '8px',
                                                                        cursor: 'pointer',
                                                                        boxShadow: 'var(--shadow-sm)',
                                                                        transition: 'all 0.15s ease',
                                                                        display: 'flex',
                                                                        alignItems: 'center',
                                                                        gap: '4px',
                                                                        minWidth: '80px',
                                                                        justifyContent: 'center'
                                                                    }}
                                                                    onMouseEnter={(e) => { e.currentTarget.style.background = '#15803d'; e.currentTarget.style.boxShadow = 'var(--shadow-sm)'; }}
                                                                    onMouseLeave={(e) => { e.currentTarget.style.background = '#16a34a'; e.currentTarget.style.boxShadow = 'var(--shadow-sm)'; }}
                                                                >
                                                                    <ChevronDown className="mj-chev" data-open={showDetails ? 'true' : 'false'} style={{ width: 14, height: 14 }} />{showDetails ? 'Hide' : ''} Details
                                                                </button>
                                                                {(applicant.previous_rounds && applicant.previous_rounds.length > 0) && (
                                                                    <button className="mj-btn mj-btn--secondary"
                                                                        onClick={() => {
                                                                            const newSet = new Set(expandedRounds);
                                                                            if (newSet.has(applicant.email)) {
                                                                                newSet.delete(applicant.email);
                                                                            } else {
                                                                                newSet.add(applicant.email);
                                                                            }
                                                                            setExpandedRounds(newSet);
                                                                        }}
                                                                        style={{
                                                                            padding: '6px 12px',
                                                                            fontSize: '13px',
                                                                            fontWeight: '600',
                                                                            color: 'var(--text-2)',
                                                                            background: 'var(--surface)',
                                                                            border: '1px solid var(--border)',
                                                                            borderRadius: '8px',
                                                                            cursor: 'pointer',
                                                                            transition: 'all 0.15s ease',
                                                                            whiteSpace: 'nowrap'
                                                                        }}
                                                                        onMouseEnter={(e) => e.currentTarget.style.background = 'var(--surface-3)'}
                                                                        onMouseLeave={(e) => e.currentTarget.style.background = 'var(--surface)'}
                                                                    >
                                                                        Rounds
                                                                    </button>
                                                                )}
                                                                <button className="mj-btn mj-btn--primary"
                                                                    onClick={() => {
                                                                        if (showOfferForm === applicant.email) {
                                                                            setShowOfferForm(null);
                                                                        } else {
                                                                            setShowOfferForm(applicant.email);
                                                                        }
                                                                    }}
                                                                    style={{
                                                                        padding: '6px 12px',
                                                                        fontSize: '13px',
                                                                        fontWeight: '600',
                                                                        color: showOfferForm === applicant.email ? 'var(--text-2)' : '#ffffff',
                                                                        background: showOfferForm === applicant.email ? 'var(--border-strong)' : 'var(--primary)',
                                                                        border: 'none',
                                                                        borderRadius: '8px',
                                                                        cursor: 'pointer',
                                                                        boxShadow: showOfferForm === applicant.email ? 'none' : 'var(--shadow-sm)',
                                                                        transition: 'all 0.15s ease',
                                                                        whiteSpace: 'nowrap'
                                                                    }}
                                                                    onMouseEnter={(e) => { 
                                                                        if (showOfferForm !== applicant.email) {
                                                                            e.currentTarget.style.background = '#15803d';
                                                                            e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                                                                        } else {
                                                                            e.currentTarget.style.background = '#94a3b8';
                                                                        }
                                                                    }}
                                                                    onMouseLeave={(e) => { 
                                                                        if (showOfferForm !== applicant.email) {
                                                                            e.currentTarget.style.background = '#16a34a';
                                                                            e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                                                                        } else {
                                                                            e.currentTarget.style.background = 'var(--border-strong)';
                                                                        }
                                                                    }}
                                                                >
                                                                    {showOfferForm === applicant.email ? 'Cancel' : 'Send Offer'}
                                                                </button>
                                                            </div>
                                                        </div>
                                                        
                                                        {showOfferForm === applicant.email && (
                                                            <div className="mj-form mj-offer" style={{
                                                                marginTop: '14px',
                                                                padding: '20px',
                                                                background: 'var(--surface)',
                                                                borderRadius: '12px',
                                                                border: '1px solid var(--border)',
                                                                boxShadow: 'var(--shadow-sm)'
                                                            }}>
                                                                <div style={{
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    gap: '10px',
                                                                    marginBottom: '14px',
                                                                    paddingBottom: '12px',
                                                                    borderBottom: '1px solid var(--success-border)'
                                                                }}>
                                                                    <div style={{
                                                                        width: '36px',
                                                                        height: '36px',
                                                                        background: 'var(--primary)',
                                                                        borderRadius: '10px',
                                                                        display: 'flex',
                                                                        alignItems: 'center',
                                                                        justifyContent: 'center',
                                                                        boxShadow: 'var(--shadow-sm)'
                                                                    }}>
                                                                        <IcMail style={{ width: 18, height: 18, color: '#ffffff' }} />
                                                                    </div>
                                                                    <div>
                                                                        <h4 style={{
                                                                            fontSize: '14px',
                                                                            fontWeight: '600',
                                                                            color: 'var(--success-text)',
                                                                            margin: 0,
                                                                            letterSpacing: '-0.2px'
                                                                        }}>
                                                                            Send Offer Letter
                                                                        </h4>
                                                                        <p style={{
                                                                            fontSize: '13px',
                                                                            color: 'var(--success-text)',
                                                                            margin: '2px 0 0 0',
                                                                            fontWeight: '500'
                                                                        }}>
                                                                            Upload and send offer to {applicant.name}
                                                                        </p>
                                                                    </div>
                                                                </div>

                                                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                                                                    <div>
                                                                        <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--success-text)', marginBottom: '4px', display: 'block' }}>
                                                                            Start Date
                                                                        </label>
                                                                        <input
                                                                            type="date"
                                                                            value={offerStartDate}
                                                                            onChange={(e) => setOfferStartDate(e.target.value)}
                                                                            style={{
                                                                                width: '100%',
                                                                                padding: '8px 10px',
                                                                                borderRadius: '8px',
                                                                                border: '1px solid var(--success-border)',
                                                                                fontSize: '13px'
                                                                            }}
                                                                        />
                                                                    </div>
                                                                    <div>
                                                                        <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--success-text)', marginBottom: '4px', display: 'block' }}>
                                                                            End Date (optional)
                                                                        </label>
                                                                        <input
                                                                            type="date"
                                                                            value={offerEndDate}
                                                                            onChange={(e) => setOfferEndDate(e.target.value)}
                                                                            style={{
                                                                                width: '100%',
                                                                                padding: '8px 10px',
                                                                                borderRadius: '8px',
                                                                                border: '1px solid var(--success-border)',
                                                                                fontSize: '13px'
                                                                            }}
                                                                        />
                                                                    </div>
                                                                    <div>
                                                                        <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--success-text)', marginBottom: '4px', display: 'block' }}>
                                                                            Duration
                                                                        </label>
                                                                        <input
                                                                            type="text"
                                                                            value={offerDuration}
                                                                            onChange={(e) => setOfferDuration(e.target.value)}
                                                                            placeholder="e.g. Full-time, 6 months"
                                                                            style={{
                                                                                width: '100%',
                                                                                padding: '8px 10px',
                                                                                borderRadius: '8px',
                                                                                border: '1px solid var(--success-border)',
                                                                                fontSize: '13px'
                                                                            }}
                                                                        />
                                                                    </div>
                                                                    <div>
                                                                        <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--success-text)', marginBottom: '4px', display: 'block' }}>
                                                                            Annual CTC
                                                                        </label>
                                                                        <input
                                                                            type="text"
                                                                            value={offerCtc}
                                                                            onChange={(e) => setOfferCtc(e.target.value)}
                                                                            placeholder="e.g. 12,00,000"
                                                                            style={{
                                                                                width: '100%',
                                                                                padding: '8px 10px',
                                                                                borderRadius: '8px',
                                                                                border: '1px solid var(--success-border)',
                                                                                fontSize: '13px'
                                                                            }}
                                                                        />
                                                                    </div>
                                                                    <div>
                                                                        <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--success-text)', marginBottom: '4px', display: 'block' }}>
                                                                            Currency
                                                                        </label>
                                                                        <select
                                                                            value={offerCurrency}
                                                                            onChange={(e) => setOfferCurrency(e.target.value as 'INR' | 'USD')}
                                                                            style={{
                                                                                width: '100%',
                                                                                padding: '8px 10px',
                                                                                borderRadius: '8px',
                                                                                border: '1px solid var(--success-border)',
                                                                                fontSize: '13px'
                                                                            }}
                                                                        >
                                                                            <option value="INR">₹ INR</option>
                                                                            <option value="USD">$ USD</option>
                                                                        </select>
                                                                    </div>
                                                                    <div>
                                                                        <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--success-text)', marginBottom: '4px', display: 'block' }}>
                                                                            Pay Frequency
                                                                        </label>
                                                                        <select
                                                                            value={offerPayFrequency}
                                                                            onChange={(e) => setOfferPayFrequency(e.target.value)}
                                                                            style={{
                                                                                width: '100%',
                                                                                padding: '8px 10px',
                                                                                borderRadius: '8px',
                                                                                border: '1px solid var(--success-border)',
                                                                                fontSize: '13px'
                                                                            }}
                                                                        >
                                                                            <option value="monthly">Monthly</option>
                                                                            <option value="quarterly">Quarterly</option>
                                                                            <option value="annual">Annual</option>
                                                                        </select>
                                                                    </div>
                                                                </div>
                                                                <div>
                                                                    <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--success-text)', marginBottom: '4px', display: 'block' }}>
                                                                        Benefits / Notes
                                                                    </label>
                                                                    <textarea
                                                                        value={offerBenefits}
                                                                        onChange={(e) => setOfferBenefits(e.target.value)}
                                                                        placeholder="List key benefits, bonus, ESOP, health insurance, etc."
                                                                        rows={3}
                                                                        style={{
                                                                            width: '100%',
                                                                            padding: '8px 10px',
                                                                            borderRadius: '8px',
                                                                            border: '1px solid var(--success-border)',
                                                                            fontSize: '13px',
                                                                            resize: 'vertical'
                                                                        }}
                                                                    />
                                                                </div>

                                                                <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                                                                    <button className="mj-btn mj-btn--primary mj-btn--lg"
                                                                        onClick={() => handleSendOffer(applicant)}
                                                                        disabled={sendingOffer || !offerStartDate || !offerDuration || !offerCtc}
                                                                        style={{
                                                                            flex: 1,
                                                                            padding: '12px 20px',
                                                                            background: (sendingOffer || !offerStartDate || !offerDuration || !offerCtc)
                                                                                ? 'var(--border-strong)'
                                                                                : 'var(--primary)',
                                                                            color: '#ffffff',
                                                                            border: 'none',
                                                                            borderRadius: '10px',
                                                                            fontSize: '13px',
                                                                            fontWeight: '600',
                                                                            cursor: (sendingOffer || !offerStartDate || !offerDuration || !offerCtc) ? 'not-allowed' : 'pointer',
                                                                            transition: 'all 0.2s ease',
                                                                            boxShadow: (sendingOffer || !offerStartDate || !offerDuration || !offerCtc)
                                                                                ? 'none'
                                                                                : 'none',
                                                                            letterSpacing: '0.3px',
                                                                            display: 'flex',
                                                                            alignItems: 'center',
                                                                            justifyContent: 'center',
                                                                            gap: '6px'
                                                                        }}
                                                                        onMouseEnter={(e) => {
                                                                            if (!(sendingOffer || !offerStartDate || !offerDuration || !offerCtc)) {
                                                                                e.currentTarget.style.transform = 'none';
                                                                                e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                                                                            }
                                                                        }}
                                                                        onMouseLeave={(e) => {
                                                                            if (!(sendingOffer || !offerStartDate || !offerDuration || !offerCtc)) {
                                                                                e.currentTarget.style.transform = 'none';
                                                                                e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                                                                            }
                                                                        }}
                                                                    >
                                                                        {sendingOffer ? (
                                                                            <>
                                                                                <span style={{
                                                                                    width: '14px',
                                                                                    height: '14px',
                                                                                    border: '1px solid var(--border)',
                                                                                    borderTop: '1px solid transparent',
                                                                                    borderRadius: '50%',
                                                                                    animation: 'spin 1s linear infinite'
                                                                                }}></span>
                                                                                Sending Offer...
                                                                            </>
                                                                        ) : (
                                                                            <>
                                                                                <IcMail style={{ width: 16, height: 16 }} />
                                                                                Send Offer Letter
                                                                            </>
                                                                        )}
                                                                    </button>
                                                                    <button className="mj-btn mj-btn--secondary mj-btn--lg"
                                                                        onClick={() => {
                                                                            setShowOfferForm(null);
                                                                        }}
                                                                        disabled={sendingOffer}
                                                                        style={{
                                                                            padding: '12px 20px',
                                                                            background: sendingOffer ? 'var(--surface-4)' : 'var(--surface-3)',
                                                                            color: sendingOffer ? 'var(--text-subtle)' : 'var(--text-2)',
                                                                            border: '1px solid',
                                                                            borderColor: sendingOffer ? 'var(--border)' : 'var(--border)',
                                                                            borderRadius: '10px',
                                                                            fontSize: '13px',
                                                                            fontWeight: '600',
                                                                            cursor: sendingOffer ? 'not-allowed' : 'pointer',
                                                                            transition: 'all 0.2s ease',
                                                                            whiteSpace: 'nowrap'
                                                                        }}
                                                                        onMouseEnter={(e) => {
                                                                            if (!sendingOffer) {
                                                                                e.currentTarget.style.background = 'var(--surface-4)';
                                                                                e.currentTarget.style.borderColor = 'var(--border-strong)';
                                                                            }
                                                                        }}
                                                                        onMouseLeave={(e) => {
                                                                            if (!sendingOffer) {
                                                                                e.currentTarget.style.background = 'var(--surface-3)';
                                                                                e.currentTarget.style.borderColor = 'var(--border)';
                                                                            }
                                                                        }}
                                                                    >
                                                                        Cancel
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        )}
                                                        
                                                        {showDetails && (
                                                            <div className="mj-details" style={{
                                                                marginTop: '12px',
                                                                padding: '14px',
                                                                background: 'var(--surface-2)',
                                                                borderRadius: '10px',
                                                                border: '1px solid var(--border)',
                                                                fontSize: '13px'
                                                            }}>
                                                                {(applicant.resume_url || applicant.profile?.resume_url) && (
                                                                    <div style={{ marginBottom: '12px', padding: '10px', background: 'var(--surface)', borderRadius: '8px', border: '1px solid var(--border)' }}>
                                                                        <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                            <span style={{ fontWeight: '600', color: 'var(--text-2)' }}>Resume:</span>
                                                                            <a 
                                                                                href={getStorageUrl(applicant.resume_url || applicant.profile?.resume_url || '')} 
                                                                                target="_blank" 
                                                                                rel="noopener noreferrer" 
                                                                                style={{
                                                                                    color: 'var(--success-text)',
                                                                                    textDecoration: 'none',
                                                                                    fontWeight: '500',
                                                                                    transition: 'all 0.15s ease'
                                                                                }}
                                                                                onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                                                                                onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                                                                            >
                                                                                View Resume
                                                                            </a>
                                                                        </p>
                                                                    </div>
                                                                )}
                                                                {(applicant.additional_details || applicant.profile?.additional_details) && (
                                                                    <div style={{
                                                                        marginBottom: '12px',
                                                                        padding: '14px',
                                                                        background: 'var(--success-soft)',
                                                                        borderRadius: '8px',
                                                                        border: '1px solid var(--success-border)',
                                                                        maxHeight: '350px',
                                                                        overflowY: 'auto'
                                                                    }}>
                                                                        <div className="mj-kv" style={{ fontSize: '13px', lineHeight: '1.8', color: 'var(--text-2)' }}>
                                                                            {(() => {
                                                                                const details = applicant.additional_details || applicant.profile?.additional_details || '';
                                                                                const lines = details.split('\n').filter((l: string) => l.trim());
                                                                                return lines.map((line: string, idx: number) => {
                                                                                    const trimmed = line.trim();
                                                                                    
                                                                                    if (!trimmed.includes(':') || trimmed.match(/^[A-Z][a-z\s]+$/)) {
                                                                                        return (
                                                                                            <p key={idx} style={{
                                                                                                fontWeight: '600',
                                                                                                color: 'var(--success-text)',
                                                                                                fontSize: '13px',
                                                                                                margin: idx === 0 ? '0 0 12px 0' : '16px 0 12px 0',
                                                                                                textTransform: 'none',
                                                                                                letterSpacing: 0
                                                                                            }}>
                                                                                                {trimmed}
                                                                                            </p>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    const colonIndex = trimmed.indexOf(':');
                                                                                    if (colonIndex > 0) {
                                                                                        const key = trimmed.substring(0, colonIndex).trim();
                                                                                        const value = trimmed.substring(colonIndex + 1).trim();
                                                                                        
                                                                                        return (
                                                                                            <div key={idx} style={{ marginBottom: '8px', paddingLeft: '0' }}>
                                                                                                <p style={{ margin: 0 }}>
                                                                                                    <span style={{ 
                                                                                                        fontWeight: '600', 
                                                                                                        color: 'var(--success-text)',
                                                                                                        fontSize: '13px'
                                                                                                    }}>
                                                                                                        {key}:
                                                                                                    </span>
                                                                                                    <span style={{ 
                                                                                                        marginLeft: '6px',
                                                                                                        color: 'var(--text-2)'
                                                                                                    }}>
                                                                                                        {value}
                                                                                                    </span>
                                                                                                </p>
                                                                                            </div>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    return (
                                                                                        <p key={idx} style={{ margin: '4px 0', color: 'var(--text-muted)' }}>
                                                                                            {trimmed}
                                                                                        </p>
                                                                                    );
                                                                                });
                                                                            })()}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                                {applicant.applied_at && (
                                                                    <div style={{ padding: '10px', background: 'var(--surface)', borderRadius: '8px', border: '1px solid var(--border)' }}>
                                                                        <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>
                                                                            <span style={{ fontWeight: '600', color: 'var(--text-2)' }}>Applied:</span> {formatDate(applicant.applied_at)}
                                                                        </p>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                        
                                                        {showRounds && applicant.previous_rounds && applicant.previous_rounds.length > 0 && (
                                                            <div className="mj-rounds" style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                                                <p style={{ fontSize: '13px', fontWeight: '600', color: 'var(--success-text)', margin: 0 }}>Interview Rounds:</p>
                                                                {applicant.previous_rounds.map((round: any, idx: number) => (
                                                                    <div key={idx} className="mj-round" style={{
                                                                        background: 'var(--surface-2)',
                                                                        border: '1px solid var(--border)',
                                                                        borderRadius: '10px',
                                                                        padding: '14px',
                                                                        fontSize: '13px',
                                                                        boxShadow: 'var(--shadow-sm)'
                                                                    }}>
                                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                                                            <p style={{ fontWeight: '600', color: 'var(--text)', margin: 0 }}>
                                                                                <span style={{ color: 'var(--text-muted)' }}>Round:</span> {round.round}
                                                                            </p>
                                                                            {round.type === 'ai_interview' && (
                                                                                <span style={{
                                                                                    background: 'var(--success-soft)',
                                                                                    color: 'var(--success-text)',
                                                                                    padding: '4px 8px',
                                                                                    borderRadius: '6px',
                                                                                    fontSize: '13px',
                                                                                    fontWeight: '600',
                                                                                    display: 'inline-flex',
                                                                                    alignItems: 'center',
                                                                                    gap: '4px'
                                                                                }}>
                                                                                    AI Interview
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                        {round.type === 'ai_interview' ? (
                                                                            <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                                                <button className="mj-btn mj-btn--secondary"
                                                                                    onClick={async () => {
                                                                                        const feedbackId = round.feedback_id;
                                                                                        if (!feedbackId) return;
                                                                                        try {
                                                                                            const token = localStorage.getItem('access_token');
                                                                                            if (!token) { alert('Please log in again'); return; }
                                                                                            const res = await fetch(`${API_BASE_URL}/api/interview-feedback/${feedbackId}`, {
                                                                                                method: 'GET',
                                                                                                headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
                                                                                            });
                                                                                            if (res && res.ok) {
                                                                                                const data = await res.json();
                                                                                                (window as any).openTranscriptModal(data);
                                                                                            } else {
                                                                                                alert('Failed to load transcript.');
                                                                                            }
                                                                                        } catch (err) {
                                                                                            alert('Error loading transcript.');
                                                                                        }
                                                                                    }}
                                                                                    style={{
                                                                                        padding: '8px 12px',
                                                                                        background: 'var(--primary)',
                                                                                        color: 'white',
                                                                                        border: 'none',
                                                                                        borderRadius: '8px',
                                                                                        fontSize: '13px',
                                                                                        fontWeight: '600',
                                                                                        cursor: 'pointer',
                                                                                        display: 'flex',
                                                                                        alignItems: 'center',
                                                                                        justifyContent: 'center',
                                                                                        gap: '6px'
                                                                                    }}
                                                                                >
                                                                                    View Transcript
                                                                                </button>
                                                                                {round.recording_path && (
                                                                                    <a className="mj-btn mj-btn--secondary"
                                                                                        href={getStorageUrl(round.recording_path)}
                                                                                        target="_blank"
                                                                                        rel="noopener noreferrer"
                                                                                        style={{
                                                                                            padding: '8px 12px',
                                                                                            background: 'var(--success-soft)',
                                                                                            color: 'var(--success-text)',
                                                                                            border: 'none',
                                                                                            borderRadius: '8px',
                                                                                            fontSize: '13px',
                                                                                            fontWeight: '600',
                                                                                            cursor: 'pointer',
                                                                                            display: 'flex',
                                                                                            alignItems: 'center',
                                                                                            justifyContent: 'center',
                                                                                            gap: '6px',
                                                                                            textDecoration: 'none'
                                                                                        }}
                                                                                    >
                                                                                        Download Recording
                                                                                    </a>
                                                                                )}
                                                                            </div>
                                                                        ) : (
                                                                            <>
                                                                                {round.interviewer_name && (
                                                                                    <p style={{ color: 'var(--text-2)', margin: '4px 0' }}>
                                                                                        <span style={{ fontWeight: '600' }}>Interviewer:</span> {round.interviewer_name} ({round.interviewer_email})
                                                                                    </p>
                                                                                )}
                                                                            </>
                                                                        )}
                                                                        {round.interview_date && (
                                                                            <p style={{ color: 'var(--text-2)', margin: '4px 0' }}>
                                                                                <span style={{ fontWeight: '600' }}>Date:</span> {round.interview_date}
                                                                            </p>
                                                                        )}
                                                                        {round.interview_time && (
                                                                            <p style={{ color: 'var(--text-2)', margin: '4px 0' }}>
                                                                                <span style={{ fontWeight: '600' }}>Time:</span> {round.interview_time}
                                                                            </p>
                                                                        )}
                                                                        {!round.type || round.type !== 'ai_interview' ? (
                                                                            <>
                                                                                {round.candidate_attended && (
                                                                                    <p style={{ color: 'var(--text-2)', margin: '4px 0' }}>
                                                                                        <span style={{ fontWeight: '600' }}>Attended:</span> {round.candidate_attended}
                                                                                    </p>
                                                                                )}
                                                                                {round.interview_outcome && (
                                                                                    <p style={{ color: 'var(--text-2)', margin: '4px 0' }}>
                                                                                        <span style={{ fontWeight: '600' }}>Outcome:</span> {round.interview_outcome}
                                                                                    </p>
                                                                                )}
                                                                            </>
                                                                        ) : null}
                                                                        {round.scores && (
                                                                            <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border-strong)' }}>
                                                                                <p style={{ fontWeight: '600', color: 'var(--text)', margin: '0 0 8px 0', fontSize: '13px' }}>Scores:</p>
                                                                                <ScoreBars scores={round.scores} />
                                                                                {round.comments && (
                                                                                    <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border-strong)' }}>
                                                                                        <p style={{ fontWeight: '600', color: 'var(--text)', margin: '0 0 8px 0', fontSize: '13px' }}>Comments:</p>
                                                                                        <p style={{ 
                                                                                            color: 'var(--text-2)', 
                                                                                            margin: 0, 
                                                                                            fontSize: '13px',
                                                                                            lineHeight: '1.5',
                                                                                            padding: '8px 12px',
                                                                                            background: 'var(--surface-2)',
                                                                                            borderRadius: '6px',
                                                                                            whiteSpace: 'pre-wrap',
                                                                                            wordBreak: 'break-word'
                                                                                        }}>
                                                                                            {round.comments}
                                                                                        </p>
                                                                                    </div>
                                                                                )}
                                                                                {(() => {
                                                                                    const scores = Object.values(round.scores) as number[];
                                                                                    const avg = (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1);
                                                                                    return (
                                                                                        <p className="mj-avg" style={{ 
                                                                                            marginTop: '8px', 
                                                                                            padding: '6px 10px',
                                                                                            background: 'var(--surface-3)',
                                                                                            borderRadius: '6px',
                                                                                            color: 'var(--text-2)', 
                                                                                            fontWeight: '600',
                                                                                            fontSize: '13px',
                                                                                            margin: '8px 0 0 0'
                                                                                        }}>
                                                                                            Average Score: {avg}/5
                                                                                        </p>
                                                                                    );
                                                                                })()}
                                                                            </div>
                                                                        )}
                                                                        {round.reason && (
                                                                            <p style={{ color: 'var(--text-2)', margin: '8px 0 0 0', fontSize: '13px', fontStyle: 'italic' }}>
                                                                                <span style={{ fontWeight: '600' }}>Reason:</span> {round.reason}
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                )}

                                {activeTab === 'offer_sent' && (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '600px', overflowY: 'auto' }}>
                                        {offerSent.length === 0 ? (
                                            <p className="mj-empty" style={{ color: 'var(--text-muted)', fontSize: '14px', textAlign: 'center', padding: '32px 0' }}>No offers sent yet</p>
                                        ) : (
                                            offerSent.map((applicant) => {
                                                const showDetails = expandedDetails.has(applicant.email);
                                                const showRounds = expandedRounds.has(applicant.email);
                                                return (
                                                    <div key={applicant._id} className="mj-cand" style={{
                                                        background: 'var(--surface)',
                                                        border: '1px solid var(--border)',
                                                        borderRadius: '10px',
                                                        padding: '16px',
                                                        boxShadow: 'var(--shadow-sm)',
                                                        transition: 'all 0.2s ease-in-out',
                                                        transform: 'none'
                                                    }}
                                                    onMouseEnter={(e) => {
                                                        e.currentTarget.style.transform = 'none';
                                                        e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                                                    }}
                                                    onMouseLeave={(e) => {
                                                        e.currentTarget.style.transform = 'none';
                                                        e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                                                    }}>
                                                        <div className="mj-cand-head" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                                                            <div className="cand-id" style={{ flex: 1, minWidth: '160px' , display: 'flex', alignItems: 'center', gap: 12 }}><span className="cand-avatar" aria-hidden="true">{initialsOf(applicant.name)}</span><div style={{ minWidth: 0, flex: 1 }}>
                                                                <h3 style={{ fontWeight: '600', color: 'var(--text)', fontSize: '15px', margin: '0 0 2px 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><CandidateName jobId={applicant.job_id || selectedJobId} email={applicant.email} name={applicant.name} source={(applicant as any).source} /><span style={{ marginLeft: 8 }}><JdScoreBadge applicant={applicant} /></span></h3>
                                                                <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{applicant.email}</p></div>
                                                            </div>
                                                            <div className="mj-actions" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: '12px', flexShrink: 0 }}>
                                                                <button className="mj-btn mj-btn--secondary"
                                                                    onClick={() => {
                                                                        const newSet = new Set(expandedDetails);
                                                                        if (newSet.has(applicant.email)) {
                                                                            newSet.delete(applicant.email);
                                                                        } else {
                                                                            newSet.add(applicant.email);
                                                                        }
                                                                        setExpandedDetails(newSet);
                                                                    }}
                                                                    style={{
                                                                        padding: '6px 12px',
                                                                        fontSize: '13px',
                                                                        fontWeight: '600',
                                                                        color: 'var(--warning-text)',
                                                                        background: 'var(--warning-soft)',
                                                                        border: 'none',
                                                                        borderRadius: '8px',
                                                                        cursor: 'pointer',
                                                                        boxShadow: 'var(--shadow-sm)',
                                                                        transition: 'all 0.15s ease',
                                                                        display: 'flex',
                                                                        alignItems: 'center',
                                                                        gap: '4px',
                                                                        minWidth: '80px',
                                                                        justifyContent: 'center'
                                                                    }}
                                                                    onMouseEnter={(e) => { e.currentTarget.style.background = '#b45309'; e.currentTarget.style.boxShadow = 'var(--shadow-sm)'; }}
                                                                    onMouseLeave={(e) => { e.currentTarget.style.background = '#d97706'; e.currentTarget.style.boxShadow = 'var(--shadow-sm)'; }}
                                                                >
                                                                    <ChevronDown className="mj-chev" data-open={showDetails ? 'true' : 'false'} style={{ width: 14, height: 14 }} />{showDetails ? 'Hide' : ''} Details
                                                                </button>
                                                                {(applicant.previous_rounds && applicant.previous_rounds.length > 0) && (
                                                                    <button className="mj-btn mj-btn--secondary"
                                                                        onClick={() => {
                                                                            const newSet = new Set(expandedRounds);
                                                                            if (newSet.has(applicant.email)) {
                                                                                newSet.delete(applicant.email);
                                                                            } else {
                                                                                newSet.add(applicant.email);
                                                                            }
                                                                            setExpandedRounds(newSet);
                                                                        }}
                                                                        style={{
                                                                            padding: '6px 12px',
                                                                            fontSize: '13px',
                                                                            fontWeight: '600',
                                                                            color: 'var(--text-2)',
                                                                            background: 'var(--surface)',
                                                                            border: '1px solid var(--border)',
                                                                            borderRadius: '8px',
                                                                            cursor: 'pointer',
                                                                            transition: 'all 0.15s ease',
                                                                            whiteSpace: 'nowrap'
                                                                        }}
                                                                        onMouseEnter={(e) => e.currentTarget.style.background = 'var(--surface-3)'}
                                                                        onMouseLeave={(e) => e.currentTarget.style.background = 'var(--surface)'}
                                                                    >
                                                                        Rounds
                                                                    </button>
                                                                )}
                                                                <span style={{
                                                                    padding: '6px 14px',
                                                                    background: 'var(--warning-soft)',
                                                                    color: 'var(--warning-text)',
                                                                    borderRadius: '12px',
                                                                    fontSize: '13px',
                                                                    fontWeight: '600',
                                                                    border: '1px solid var(--warning-border)',
                                                                    whiteSpace: 'nowrap',
                                                                    boxShadow: 'var(--shadow-xs)'
                                                                }}>
                                                                    Offer Sent
                                                                </span>
                                                            </div>
                                                        </div>
                                                        
                                                        {showDetails && (
                                                            <div className="mj-details" style={{
                                                                marginTop: '12px',
                                                                padding: '14px',
                                                                background: 'var(--surface-2)',
                                                                borderRadius: '10px',
                                                                border: '1px solid var(--border)',
                                                                fontSize: '13px'
                                                            }}>
                                                                {(applicant.resume_url || applicant.profile?.resume_url) && (
                                                                    <div style={{ marginBottom: '12px', padding: '10px', background: 'var(--surface)', borderRadius: '8px', border: '1px solid var(--border)' }}>
                                                                        <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                            <span style={{ fontWeight: '600', color: 'var(--text-2)' }}>Resume:</span>
                                                                            <a 
                                                                                href={getStorageUrl(applicant.resume_url || applicant.profile?.resume_url || '')} 
                                                                                target="_blank" 
                                                                                rel="noopener noreferrer" 
                                                                                style={{
                                                                                    color: 'var(--warning-text)',
                                                                                    textDecoration: 'none',
                                                                                    fontWeight: '500',
                                                                                    transition: 'all 0.15s ease'
                                                                                }}
                                                                                onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                                                                                onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                                                                            >
                                                                                View Resume
                                                                            </a>
                                                                        </p>
                                                                    </div>
                                                                )}
                                                                {(applicant.additional_details || applicant.profile?.additional_details) && (
                                                                    <div style={{
                                                                        marginBottom: '12px',
                                                                        padding: '14px',
                                                                        background: 'var(--warning-soft)',
                                                                        borderRadius: '8px',
                                                                        border: '1px solid var(--warning-border)',
                                                                        maxHeight: '350px',
                                                                        overflowY: 'auto'
                                                                    }}>
                                                                        <div className="mj-kv" style={{ fontSize: '13px', lineHeight: '1.8', color: 'var(--text-2)' }}>
                                                                            {(() => {
                                                                                const details = applicant.additional_details || applicant.profile?.additional_details || '';
                                                                                const lines = details.split('\n').filter((l: string) => l.trim());
                                                                                return lines.map((line: string, idx: number) => {
                                                                                    const trimmed = line.trim();
                                                                                    
                                                                                    if (!trimmed.includes(':') || trimmed.match(/^[A-Z][a-z\s]+$/)) {
                                                                                        return (
                                                                                            <p key={idx} style={{
                                                                                                fontWeight: '600',
                                                                                                color: 'var(--warning-text)',
                                                                                                fontSize: '13px',
                                                                                                margin: idx === 0 ? '0 0 12px 0' : '16px 0 12px 0',
                                                                                                textTransform: 'none',
                                                                                                letterSpacing: 0
                                                                                            }}>
                                                                                                {trimmed}
                                                                                            </p>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    const colonIndex = trimmed.indexOf(':');
                                                                                    if (colonIndex > 0) {
                                                                                        const key = trimmed.substring(0, colonIndex).trim();
                                                                                        const value = trimmed.substring(colonIndex + 1).trim();
                                                                                        
                                                                                        return (
                                                                                            <div key={idx} style={{ marginBottom: '8px', paddingLeft: '0' }}>
                                                                                                <p style={{ margin: 0 }}>
                                                                                                    <span style={{ 
                                                                                                        fontWeight: '600', 
                                                                                                        color: 'var(--warning-text)',
                                                                                                        fontSize: '13px'
                                                                                                    }}>
                                                                                                        {key}:
                                                                                                    </span>
                                                                                                    <span style={{ 
                                                                                                        marginLeft: '6px',
                                                                                                        color: 'var(--text-2)'
                                                                                                    }}>
                                                                                                        {value}
                                                                                                    </span>
                                                                                                </p>
                                                                                            </div>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    return (
                                                                                        <p key={idx} style={{ margin: '4px 0', color: 'var(--text-muted)' }}>
                                                                                            {trimmed}
                                                                                        </p>
                                                                                    );
                                                                                });
                                                                            })()}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                                {applicant.applied_at && (
                                                                    <div style={{ padding: '10px', background: 'var(--surface)', borderRadius: '8px', border: '1px solid var(--border)' }}>
                                                                        <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>
                                                                            <span style={{ fontWeight: '600', color: 'var(--text-2)' }}>Applied:</span> {formatDate(applicant.applied_at)}
                                                                        </p>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                        
                                                        {showRounds && applicant.previous_rounds && applicant.previous_rounds.length > 0 && (
                                                            <div className="mj-rounds" style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                                                <p style={{ fontSize: '13px', fontWeight: '600', color: 'var(--warning-text)', margin: 0 }}>Interview Rounds:</p>
                                                                {applicant.previous_rounds.map((round: any, idx: number) => (
                                                                    <div key={idx} className="mj-round" style={{
                                                                        background: 'var(--surface-2)',
                                                                        border: '1px solid var(--border)',
                                                                        borderRadius: '10px',
                                                                        padding: '14px',
                                                                        fontSize: '13px',
                                                                        boxShadow: 'var(--shadow-sm)'
                                                                    }}>
                                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                                                            <p style={{ fontWeight: '600', color: 'var(--text)', margin: 0 }}>
                                                                                <span style={{ color: 'var(--text-muted)' }}>Round:</span> {round.round}
                                                                            </p>
                                                                            {round.type === 'ai_interview' && (
                                                                                <span style={{ background: 'var(--success-soft)', color: 'var(--success-text)', padding: '4px 8px', borderRadius: '6px', fontSize: '13px', fontWeight: '600' }}>AI Interview</span>
                                                                            )}
                                                                        </div>
                                                                        {round.type === 'ai_interview' ? (
                                                                            <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                                                <button className="mj-btn mj-btn--secondary" onClick={async () => { if (!round.feedback_id) return; try { const token = localStorage.getItem('access_token'); if (!token) return; const res = await fetch(`${API_BASE_URL}/api/interview-feedback/${round.feedback_id}`, { method: 'GET', headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' } }); if (res?.ok) { const data = await res.json(); (window as any).openTranscriptModal(data); } else { alert('Failed to load transcript.'); } } catch { alert('Error loading transcript.'); } }} style={{ padding: '8px 12px', background: 'var(--primary)', color: 'white', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}>View Transcript</button>
                                                                                {round.recording_path && <a className="mj-btn mj-btn--secondary" href={getStorageUrl(round.recording_path)} target="_blank" rel="noopener noreferrer" style={{ padding: '8px 12px', background: 'var(--success-soft)', color: 'var(--success-text)', borderRadius: '8px', fontSize: '13px', fontWeight: '600', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>Download Recording</a>}
                                                                            </div>
                                                                        ) : (
                                                                            round.interviewer_name && <p style={{ color: 'var(--text-2)', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Interviewer:</span> {round.interviewer_name} ({round.interviewer_email})</p>
                                                                        )}
                                                                        {round.interview_date && <p style={{ color: 'var(--text-2)', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Date:</span> {round.interview_date}</p>}
                                                                        {round.interview_time && <p style={{ color: 'var(--text-2)', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Time:</span> {round.interview_time}</p>}
                                                                        {(!round.type || round.type !== 'ai_interview') && (
                                                                            <>
                                                                                {round.candidate_attended && <p style={{ color: 'var(--text-2)', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Attended:</span> {round.candidate_attended}</p>}
                                                                                {round.interview_outcome && <p style={{ color: 'var(--text-2)', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Outcome:</span> {round.interview_outcome}</p>}
                                                                            </>
                                                                        )}
                                                                        {round.scores && (
                                                                            <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border-strong)' }}>
                                                                                <p style={{ fontWeight: '600', color: 'var(--text)', margin: '0 0 8px 0', fontSize: '13px' }}>Scores:</p>
                                                                                <ScoreBars scores={round.scores} />
                                                                                {round.comments && (
                                                                                    <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border-strong)' }}>
                                                                                        <p style={{ fontWeight: '600', color: 'var(--text)', margin: '0 0 8px 0', fontSize: '13px' }}>Comments:</p>
                                                                                        <p style={{ 
                                                                                            color: 'var(--text-2)', 
                                                                                            margin: 0, 
                                                                                            fontSize: '13px',
                                                                                            lineHeight: '1.5',
                                                                                            padding: '8px 12px',
                                                                                            background: 'var(--surface-2)',
                                                                                            borderRadius: '6px',
                                                                                            whiteSpace: 'pre-wrap',
                                                                                            wordBreak: 'break-word'
                                                                                        }}>
                                                                                            {round.comments}
                                                                                        </p>
                                                                                    </div>
                                                                                )}
                                                                                {(() => {
                                                                                    const scores = Object.values(round.scores) as number[];
                                                                                    const avg = (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1);
                                                                                    return (
                                                                                        <p className="mj-avg" style={{ 
                                                                                            marginTop: '8px', 
                                                                                            padding: '6px 10px',
                                                                                            background: 'var(--surface-3)',
                                                                                            borderRadius: '6px',
                                                                                            color: 'var(--text-2)', 
                                                                                            fontWeight: '600',
                                                                                            fontSize: '13px',
                                                                                            margin: '8px 0 0 0'
                                                                                        }}>
                                                                                            Average Score: {avg}/5
                                                                                        </p>
                                                                                    );
                                                                                })()}
                                                                            </div>
                                                                        )}
                                                                        {round.reason && (
                                                                            <p style={{ color: 'var(--text-2)', margin: '8px 0 0 0', fontSize: '13px', fontStyle: 'italic' }}>
                                                                                <span style={{ fontWeight: '600' }}>Reason:</span> {round.reason}
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                )}

                                {activeTab === 'offer_accepted' && (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '600px', overflowY: 'auto' }}>
                                        {offerAccepted.length === 0 ? (
                                            <p className="mj-empty" style={{ color: 'var(--text-muted)', fontSize: '14px', textAlign: 'center', padding: '32px 0' }}>No offers accepted yet</p>
                                        ) : (
                                            offerAccepted.map((applicant) => {
                                                const showDetails = expandedDetails.has(applicant.email);
                                                const showRounds = expandedRounds.has(applicant.email);
                                                return (
                                                    <div key={applicant._id} className="mj-cand" style={{
                                                        background: 'var(--surface)',
                                                        border: '1px solid var(--border)',
                                                        borderRadius: '10px',
                                                        padding: '16px',
                                                        boxShadow: 'var(--shadow-sm)',
                                                        transition: 'all 0.2s ease-in-out',
                                                        transform: 'none'
                                                    }}
                                                    onMouseEnter={(e) => {
                                                        e.currentTarget.style.transform = 'none';
                                                        e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                                                    }}
                                                    onMouseLeave={(e) => {
                                                        e.currentTarget.style.transform = 'none';
                                                        e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                                                    }}>
                                                        <div className="mj-cand-head" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                                                            <div className="cand-id" style={{ flex: 1, minWidth: '160px' , display: 'flex', alignItems: 'center', gap: 12 }}><span className="cand-avatar" aria-hidden="true">{initialsOf(applicant.name)}</span><div style={{ minWidth: 0, flex: 1 }}>
                                                                <h3 style={{ fontWeight: '600', color: 'var(--text)', fontSize: '15px', margin: '0 0 2px 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><CandidateName jobId={applicant.job_id || selectedJobId} email={applicant.email} name={applicant.name} source={(applicant as any).source} /><span style={{ marginLeft: 8 }}><JdScoreBadge applicant={applicant} /></span></h3>
                                                                <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{applicant.email}</p></div>
                                                            </div>
                                                            <div className="mj-actions" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: '12px', flexShrink: 0 }}>
                                                                <button className="mj-btn mj-btn--secondary"
                                                                    onClick={() => {
                                                                        const newSet = new Set(expandedDetails);
                                                                        if (newSet.has(applicant.email)) {
                                                                            newSet.delete(applicant.email);
                                                                        } else {
                                                                            newSet.add(applicant.email);
                                                                        }
                                                                        setExpandedDetails(newSet);
                                                                    }}
                                                                    style={{
                                                                        padding: '6px 12px',
                                                                        fontSize: '13px',
                                                                        fontWeight: '600',
                                                                        color: 'var(--success-text)',
                                                                        background: 'var(--success-soft)',
                                                                        border: 'none',
                                                                        borderRadius: '8px',
                                                                        cursor: 'pointer',
                                                                        boxShadow: 'var(--shadow-sm)',
                                                                        transition: 'all 0.15s ease',
                                                                        display: 'flex',
                                                                        alignItems: 'center',
                                                                        gap: '4px',
                                                                        minWidth: '80px',
                                                                        justifyContent: 'center'
                                                                    }}
                                                                    onMouseEnter={(e) => { e.currentTarget.style.background = '#15803d'; e.currentTarget.style.boxShadow = 'var(--shadow-sm)'; }}
                                                                    onMouseLeave={(e) => { e.currentTarget.style.background = '#16a34a'; e.currentTarget.style.boxShadow = 'var(--shadow-sm)'; }}
                                                                >
                                                                    <ChevronDown className="mj-chev" data-open={showDetails ? 'true' : 'false'} style={{ width: 14, height: 14 }} />{showDetails ? 'Hide' : ''} Details
                                                                </button>
                                                                {(applicant.previous_rounds && applicant.previous_rounds.length > 0) && (
                                                                    <button className="mj-btn mj-btn--secondary"
                                                                        onClick={() => {
                                                                            const newSet = new Set(expandedRounds);
                                                                            if (newSet.has(applicant.email)) {
                                                                                newSet.delete(applicant.email);
                                                                            } else {
                                                                                newSet.add(applicant.email);
                                                                            }
                                                                            setExpandedRounds(newSet);
                                                                        }}
                                                                        style={{
                                                                            padding: '6px 12px',
                                                                            fontSize: '13px',
                                                                            fontWeight: '600',
                                                                            color: 'var(--text-2)',
                                                                            background: 'var(--surface)',
                                                                            border: '1px solid var(--border)',
                                                                            borderRadius: '8px',
                                                                            cursor: 'pointer',
                                                                            transition: 'all 0.15s ease',
                                                                            whiteSpace: 'nowrap'
                                                                        }}
                                                                        onMouseEnter={(e) => e.currentTarget.style.background = 'var(--surface-3)'}
                                                                        onMouseLeave={(e) => e.currentTarget.style.background = 'var(--surface)'}
                                                                    >
                                                                        Rounds
                                                                    </button>
                                                                )}
                                                                <span style={{
                                                                    padding: '6px 14px',
                                                                    background: 'var(--success-soft)',
                                                                    color: 'var(--success-text)',
                                                                    borderRadius: '12px',
                                                                    fontSize: '13px',
                                                                    fontWeight: '600',
                                                                    border: '1px solid var(--success-border)',
                                                                    whiteSpace: 'nowrap',
                                                                    boxShadow: 'var(--shadow-xs)'
                                                                }}>
                                                                    Accepted
                                                                </span>
                                                            </div>
                                                        </div>
                                                        
                                                        {showDetails && (
                                                            <div className="mj-details" style={{
                                                                marginTop: '12px',
                                                                padding: '14px',
                                                                background: 'var(--surface-2)',
                                                                borderRadius: '10px',
                                                                border: '1px solid var(--border)',
                                                                fontSize: '13px'
                                                            }}>
                                                                {(applicant.resume_url || applicant.profile?.resume_url) && (
                                                                    <div style={{ marginBottom: '12px', padding: '10px', background: 'var(--surface)', borderRadius: '8px', border: '1px solid var(--border)' }}>
                                                                        <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                            <span style={{ fontWeight: '600', color: 'var(--text-2)' }}>Resume:</span>
                                                                            <a 
                                                                                href={getStorageUrl(applicant.resume_url || applicant.profile?.resume_url || '')} 
                                                                                target="_blank" 
                                                                                rel="noopener noreferrer" 
                                                                                style={{
                                                                                    color: 'var(--success-text)',
                                                                                    textDecoration: 'none',
                                                                                    fontWeight: '500',
                                                                                    transition: 'all 0.15s ease'
                                                                                }}
                                                                                onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                                                                                onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                                                                            >
                                                                                View Resume
                                                                            </a>
                                                                        </p>
                                                                    </div>
                                                                )}
                                                                {(applicant.additional_details || applicant.profile?.additional_details) && (
                                                                    <div style={{
                                                                        marginBottom: '12px',
                                                                        padding: '14px',
                                                                        background: 'var(--success-soft)',
                                                                        borderRadius: '8px',
                                                                        border: '1px solid var(--success-border)',
                                                                        maxHeight: '350px',
                                                                        overflowY: 'auto'
                                                                    }}>
                                                                        <div className="mj-kv" style={{ fontSize: '13px', lineHeight: '1.8', color: 'var(--text-2)' }}>
                                                                            {(() => {
                                                                                const details = applicant.additional_details || applicant.profile?.additional_details || '';
                                                                                const lines = details.split('\n').filter((l: string) => l.trim());
                                                                                return lines.map((line: string, idx: number) => {
                                                                                    const trimmed = line.trim();
                                                                                    
                                                                                    if (!trimmed.includes(':') || trimmed.match(/^[A-Z][a-z\s]+$/)) {
                                                                                        return (
                                                                                            <p key={idx} style={{
                                                                                                fontWeight: '600',
                                                                                                color: 'var(--success-text)',
                                                                                                fontSize: '13px',
                                                                                                margin: idx === 0 ? '0 0 12px 0' : '16px 0 12px 0',
                                                                                                textTransform: 'none',
                                                                                                letterSpacing: 0
                                                                                            }}>
                                                                                                {trimmed}
                                                                                            </p>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    const colonIndex = trimmed.indexOf(':');
                                                                                    if (colonIndex > 0) {
                                                                                        const key = trimmed.substring(0, colonIndex).trim();
                                                                                        const value = trimmed.substring(colonIndex + 1).trim();
                                                                                        
                                                                                        return (
                                                                                            <div key={idx} style={{ marginBottom: '8px', paddingLeft: '0' }}>
                                                                                                <p style={{ margin: 0 }}>
                                                                                                    <span style={{ 
                                                                                                        fontWeight: '600', 
                                                                                                        color: 'var(--success-text)',
                                                                                                        fontSize: '13px'
                                                                                                    }}>
                                                                                                        {key}:
                                                                                                    </span>
                                                                                                    <span style={{ 
                                                                                                        marginLeft: '6px',
                                                                                                        color: 'var(--text-2)'
                                                                                                    }}>
                                                                                                        {value}
                                                                                                    </span>
                                                                                                </p>
                                                                                            </div>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    return (
                                                                                        <p key={idx} style={{ margin: '4px 0', color: 'var(--text-muted)' }}>
                                                                                            {trimmed}
                                                                                        </p>
                                                                                    );
                                                                                });
                                                                            })()}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                                {applicant.applied_at && (
                                                                    <div style={{ padding: '10px', background: 'var(--surface)', borderRadius: '8px', border: '1px solid var(--border)' }}>
                                                                        <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>
                                                                            <span style={{ fontWeight: '600', color: 'var(--text-2)' }}>Applied:</span> {formatDate(applicant.applied_at)}
                                                                        </p>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                        
                                                        {showRounds && applicant.previous_rounds && applicant.previous_rounds.length > 0 && (
                                                            <div className="mj-rounds" style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                                                <p style={{ fontSize: '13px', fontWeight: '600', color: 'var(--success-text)', margin: 0 }}>Interview Rounds:</p>
                                                                {applicant.previous_rounds.map((round: any, idx: number) => (
                                                                    <div key={idx} className="mj-round" style={{
                                                                        background: 'var(--surface-2)',
                                                                        border: '1px solid var(--border)',
                                                                        borderRadius: '10px',
                                                                        padding: '14px',
                                                                        fontSize: '13px',
                                                                        boxShadow: 'var(--shadow-sm)'
                                                                    }}>
                                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                                                            <p style={{ fontWeight: '600', color: 'var(--text)', margin: 0 }}>
                                                                                <span style={{ color: 'var(--text-muted)' }}>Round:</span> {round.round}
                                                                            </p>
                                                                            {round.type === 'ai_interview' && (
                                                                                <span style={{ background: 'var(--success-soft)', color: 'var(--success-text)', padding: '4px 8px', borderRadius: '6px', fontSize: '13px', fontWeight: '600' }}>AI Interview</span>
                                                                            )}
                                                                        </div>
                                                                        {round.type === 'ai_interview' ? (
                                                                            <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                                                <button className="mj-btn mj-btn--secondary" onClick={async () => { if (!round.feedback_id) return; try { const token = localStorage.getItem('access_token'); if (!token) return; const res = await fetch(`${API_BASE_URL}/api/interview-feedback/${round.feedback_id}`, { method: 'GET', headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' } }); if (res?.ok) { const data = await res.json(); (window as any).openTranscriptModal(data); } else { alert('Failed to load transcript.'); } } catch { alert('Error loading transcript.'); } }} style={{ padding: '8px 12px', background: 'var(--primary)', color: 'white', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}>View Transcript</button>
                                                                                {round.recording_path && <a className="mj-btn mj-btn--secondary" href={getStorageUrl(round.recording_path)} target="_blank" rel="noopener noreferrer" style={{ padding: '8px 12px', background: 'var(--success-soft)', color: 'var(--success-text)', borderRadius: '8px', fontSize: '13px', fontWeight: '600', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>Download Recording</a>}
                                                                            </div>
                                                                        ) : (
                                                                            round.interviewer_name && <p style={{ color: 'var(--text-2)', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Interviewer:</span> {round.interviewer_name} ({round.interviewer_email})</p>
                                                                        )}
                                                                        {round.interview_date && <p style={{ color: 'var(--text-2)', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Date:</span> {round.interview_date}</p>}
                                                                        {round.interview_time && <p style={{ color: 'var(--text-2)', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Time:</span> {round.interview_time}</p>}
                                                                        {(!round.type || round.type !== 'ai_interview') && (
                                                                            <>
                                                                                {round.candidate_attended && <p style={{ color: 'var(--text-2)', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Attended:</span> {round.candidate_attended}</p>}
                                                                                {round.interview_outcome && <p style={{ color: 'var(--text-2)', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Outcome:</span> {round.interview_outcome}</p>}
                                                                            </>
                                                                        )}
                                                                        {round.scores && (
                                                                            <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border-strong)' }}>
                                                                                <p style={{ fontWeight: '600', color: 'var(--text)', margin: '0 0 8px 0', fontSize: '13px' }}>Scores:</p>
                                                                                <ScoreBars scores={round.scores} />
                                                                                {round.comments && (
                                                                                    <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border-strong)' }}>
                                                                                        <p style={{ fontWeight: '600', color: 'var(--text)', margin: '0 0 8px 0', fontSize: '13px' }}>Comments:</p>
                                                                                        <p style={{ 
                                                                                            color: 'var(--text-2)', 
                                                                                            margin: 0, 
                                                                                            fontSize: '13px',
                                                                                            lineHeight: '1.5',
                                                                                            padding: '8px 12px',
                                                                                            background: 'var(--surface-2)',
                                                                                            borderRadius: '6px',
                                                                                            whiteSpace: 'pre-wrap',
                                                                                            wordBreak: 'break-word'
                                                                                        }}>
                                                                                            {round.comments}
                                                                                        </p>
                                                                                    </div>
                                                                                )}
                                                                                {(() => {
                                                                                    const scores = Object.values(round.scores) as number[];
                                                                                    const avg = (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1);
                                                                                    return (
                                                                                        <p className="mj-avg" style={{ 
                                                                                            marginTop: '8px', 
                                                                                            padding: '6px 10px',
                                                                                            background: 'var(--surface-3)',
                                                                                            borderRadius: '6px',
                                                                                            color: 'var(--text-2)', 
                                                                                            fontWeight: '600',
                                                                                            fontSize: '13px',
                                                                                            margin: '8px 0 0 0'
                                                                                        }}>
                                                                                            Average Score: {avg}/5
                                                                                        </p>
                                                                                    );
                                                                                })()}
                                                                            </div>
                                                                        )}
                                                                        {round.reason && (
                                                                            <p style={{ color: 'var(--text-2)', margin: '8px 0 0 0', fontSize: '13px', fontStyle: 'italic' }}>
                                                                                <span style={{ fontWeight: '600' }}>Reason:</span> {round.reason}
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                ) : (
                    <div style={{ 
                        textAlign: 'center', 
                        padding: '80px 20px',
                        background: 'var(--surface)',
                        borderRadius: '12px',
                        boxShadow: 'var(--shadow-md)',
                        border: '1px solid var(--border)'
                    }}>
                        <div style={{ 
                            background: 'var(--accent-soft)',
                            borderRadius: '12px',
                            width: '120px',
                            height: '120px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            margin: '0 auto 24px'
                        }}>
                            <Briefcase style={{ width: '64px', height: '64px', color: 'var(--accent-text)' }} />
                        </div>
                        <h3 style={{ fontSize: '24px', fontWeight: '600', color: 'var(--text)', margin: '0 0 8px 0' }}>
                            {ongoingJobs.length === 0 ? 'No jobs to manage' : 'Select a job to manage applicants'}
                        </h3>
                        <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '15px' }}>
                            {ongoingJobs.length === 0 
                                ? 'Post a job from Organization Job Post, then manage applicants here.' 
                                : 'Select an open or ongoing job from the dropdown above.'}
                        </p>
                    </div>
                )}
                </main>
            </div>

            {/* Schedule Interview Form Modal - Rendered at Root Level */}
            {showScheduleForm && (
                <div className="mj-overlay" style={{
                    position: 'fixed',
                    top: '0',
                    left: '0',
                    right: '0',
                    bottom: '0',
                    background: 'rgba(0, 0, 0, 0.6)',
                    backdropFilter: 'blur(8px)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: '9999',
                    padding: '16px',
                    animation: 'fadeIn 0.2s ease-out'
                }}
                onClick={(e) => {
                    if (e.target === e.currentTarget) {
                        setShowScheduleForm(null);
                        setScheduleFormError(null);
                        setSelectedRound('');
                        setSelectedTeam('');
                        setSelectedLocationType('');
                        setIsAIInterview(false);
                    }
                }}>
                    <div className="mj-modal" style={{
                        background: 'var(--surface)',
                        borderRadius: 12,
                        maxWidth: 520,
                        width: '100%',
                        boxShadow: 'var(--shadow-lg)',
                        overflow: 'hidden',
                        animation: 'slideUpFade 0.3s ease-out'
                    }}
                    onClick={(e) => e.stopPropagation()}>
                        {/* Header */}
                        <div style={{
                            background: 'var(--surface-2)',
                            padding: '18px 22px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            borderBottom: '1px solid var(--border)'
                        }}>
                            <div>
                                <h3 style={{
                                    fontSize: 18,
                                    fontWeight: 600,
                                    color: 'var(--text)',
                                    margin: 0,
                                    letterSpacing: 0
                                }}>
                                    Schedule Interview
                                </h3>
                                <p style={{
                                    fontSize: 13,
                                    color: 'var(--text-muted)',
                                    margin: '4px 0 0 0'
                                }}>
                                    Send a structured interview invite to this candidate.
                                </p>
                            </div>
                            <button className="mj-icon-btn" aria-label="Close"
                                onClick={() => {
                                    setShowScheduleForm(null);
                                    setScheduleFormError(null);
                                    setSelectedRound('');
                                    setSelectedTeam('');
                                    setSelectedLocationType('');
                                    setIsAIInterview(false);
                                }}
                                style={{
                                    background: 'var(--surface-4)',
                                    border: 'none',
                                    borderRadius: 999,
                                    padding: 8,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    transition: 'background 0.15s ease'
                                }}
                            >
                                <X style={{ width: 18, height: 18, color: 'var(--text-2)' }} />
                            </button>
                        </div>

                        {/* Form Content */}
                        <div className="mj-form" style={{ padding: '28px' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
                                {/* Select Round */}
                                <div>
                                    <label style={{
                                        fontSize: '14px',
                                        fontWeight: '600',
                                        color: 'var(--text-2)',
                                        marginBottom: '10px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px'
                                    }}>
                                        Select Interview Round <span style={{ color: 'var(--danger-text)' }}>*</span>
                                    </label>
                                    <div style={{ position: 'relative' }}>
                                        <select
                                            value={selectedRound}
                                            onChange={(e) => {
                                                const newRound = e.target.value;
                                                setSelectedRound(newRound);
                                                // When switching to a non–Initial Screening round, clear AI interview so Team/Location dropdowns show
                                                if (newRound !== 'Initial Screening Round') {
                                                    setIsAIInterview(false);
                                                }
                                            }}
                                            style={{
                                                width: '100%',
                                                padding: '12px 14px',
                                                fontSize: '14px',
                                                border: '1px solid var(--border)',
                                                borderRadius: '12px',
                                                background: 'var(--surface-2)',
                                                color: 'var(--text)',
                                                outline: 'none',
                                                appearance: 'none',
                                                cursor: 'pointer',
                                                transition: 'all 0.2s ease',
                                                paddingRight: '40px',
                                                fontWeight: '500'
                                            }}
                                            onFocus={(e) => {
                                                e.currentTarget.style.borderColor = 'var(--accent)';
                                                e.currentTarget.style.background = 'var(--surface)';
                                                e.currentTarget.style.boxShadow = 'var(--focus-ring)';
                                            }}
                                            onBlur={(e) => {
                                                e.currentTarget.style.borderColor = 'var(--border)';
                                                e.currentTarget.style.background = 'var(--surface-2)';
                                                e.currentTarget.style.boxShadow = 'none';
                                            }}
                                        >
                                            <option value="">-- Choose Interview Round --</option>
                                            {roundOptions.map((round) => (
                                                <option key={round} value={round}>
                                                    {round}
                                                </option>
                                            ))}
                                        </select>
                                        <ChevronDown style={{
                                            position: 'absolute',
                                            right: '14px',
                                            top: '50%',
                                            transform: 'translateY(-50%)',
                                            width: '18px',
                                            height: '18px',
                                            color: 'var(--text-muted)',
                                            pointerEvents: 'none'
                                        }} />
                                    </div>
                                </div>

                                {/* AI Interview Checkbox - Only show for Initial Screening Round */}
                                {selectedRound === 'Initial Screening Round' && (
                                    <div className="mj-ai-panel" style={{
                                        padding: '16px',
                                        background: 'var(--surface)',
                                        border: '1px solid var(--border)',
                                        borderRadius: '12px',
                                        marginTop: '-6px'
                                    }}>
                                        <label style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '12px',
                                            cursor: 'pointer',
                                            fontSize: '14px',
                                            fontWeight: '600',
                                            color: 'var(--success-text)'
                                        }}>
                                            <input
                                                type="checkbox"
                                                checked={isAIInterview}
                                                onChange={(e) => {
                                                    setIsAIInterview(e.target.checked);
                                                    if (e.target.checked) {
                                                        // Reset team and location when AI interview is selected
                                                        setSelectedTeam('');
                                                        setSelectedLocationType('');
                                                    }
                                                }}
                                                style={{
                                                    width: '20px',
                                                    height: '20px',
                                                    cursor: 'pointer',
                                                    accentColor: 'var(--accent)'
                                                }}
                                            />
                                            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                Conduct interview with AI
                                            </span>
                                        </label>
                                        {isAIInterview && (
                                            <p style={{
                                                margin: '8px 0 0 32px',
                                                fontSize: '13px',
                                                color: 'var(--success-text)',
                                                lineHeight: '1.5'
                                            }}>
                                                The candidate will be interviewed by our AI system. Team and location are not required for AI interviews.
                                            </p>
                                        )}
                                        {isAIInterview && (
                                            <div style={{ margin: '12px 0 0 32px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(140px, 100%), 1fr))', gap: '10px', minWidth: 0 }}>
                                                <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--success-text)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                    Questions
                                                    <select value={aiSettings.num_questions} onChange={(e) => setAiSettings({ ...aiSettings, num_questions: Number(e.target.value) })} style={{ padding: '8px', borderRadius: '8px', border: '1px solid var(--success-border)', fontSize: '13px', width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
                                                        {[4, 5, 6, 7, 8, 10].map((n) => <option key={n} value={n}>{n} questions</option>)}
                                                    </select>
                                                </label>
                                                <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--success-text)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                    Duration
                                                    <select value={aiSettings.duration_minutes} onChange={(e) => setAiSettings({ ...aiSettings, duration_minutes: Number(e.target.value) })} style={{ padding: '8px', borderRadius: '8px', border: '1px solid var(--success-border)', fontSize: '13px', width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
                                                        {[10, 15, 20, 25, 30, 40].map((n) => <option key={n} value={n}>{n} minutes</option>)}
                                                    </select>
                                                </label>
                                                <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--success-text)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                    Difficulty
                                                    <select value={aiSettings.difficulty} onChange={(e) => setAiSettings({ ...aiSettings, difficulty: e.target.value })} style={{ padding: '8px', borderRadius: '8px', border: '1px solid var(--success-border)', fontSize: '13px', width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
                                                        <option value="easy">Easy</option>
                                                        <option value="medium">Medium</option>
                                                        <option value="hard">Hard</option>
                                                    </select>
                                                </label>
                                                <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--success-text)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                    Type
                                                    <select value={aiSettings.interview_type} onChange={(e) => setAiSettings({ ...aiSettings, interview_type: e.target.value })} style={{ padding: '8px', borderRadius: '8px', border: '1px solid var(--success-border)', fontSize: '13px', width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
                                                        <option value="mixed">Technical + Behavioral</option>
                                                        <option value="technical">Technical</option>
                                                        <option value="behavioral">Behavioral</option>
                                                    </select>
                                                </label>
                                                <label style={{ gridColumn: '1 / -1', fontSize: '13px', fontWeight: 600, color: 'var(--success-text)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                    Questions the AI must ask (optional, one per line, max 10)
                                                    <textarea rows={3} maxLength={3000} value={mustAskText} onChange={(e) => setMustAskText(e.target.value)}
                                                        placeholder={'e.g. What is your notice period?\nExplain how you would design a rate limiter.'}
                                                        style={{ padding: '8px', borderRadius: '8px', border: '1px solid var(--success-border)', fontSize: '13px', width: '100%', minWidth: 0, boxSizing: 'border-box', fontFamily: 'inherit', resize: 'vertical' }} />
                                                    <span style={{ fontWeight: 400, color: 'var(--success-text)' }}>The AI asks each one at the right point: technical ones in the technical part, general ones later.</span>
                                                </label>
                                                <label style={{ gridColumn: '1 / -1', fontSize: '13px', fontWeight: 600, color: 'var(--success-text)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                    Focus areas (optional)
                                                    <input type="text" maxLength={300} value={aiSettings.focus_areas} onChange={(e) => setAiSettings({ ...aiSettings, focus_areas: e.target.value })} placeholder="e.g. React, REST APIs, communication" style={{ padding: '8px', borderRadius: '8px', border: '1px solid var(--success-border)', fontSize: '13px', width: '100%', minWidth: 0, boxSizing: 'border-box' }} />
                                                </label>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {!isAIInterview && (
                                    <label data-testid="final-round-option" style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', padding: '12px 14px', border: `1px solid ${isFinalRound ? 'var(--accent)' : 'var(--border)'}`, background: isFinalRound ? 'var(--accent-soft)' : 'var(--surface)', borderRadius: '10px', cursor: 'pointer' }}>
                                        <input type="checkbox" checked={isFinalRound} onChange={(e) => setIsFinalRound(e.target.checked)} style={{ width: '18px', height: '18px', marginTop: '2px', accentColor: 'var(--accent)' }} />
                                        <span style={{ fontSize: '14px', color: 'var(--text)' }}>
                                            <strong>This is the final round</strong>
                                            <span style={{ display: 'block', fontSize: '13px', color: 'var(--text-muted)', marginTop: '2px' }}>
                                                The interviewer only submits a review. You make the final decision (Selected / On hold / Rejected) in the HR Decision tab.
                                            </span>
                                        </span>
                                    </label>
                                )}

                                {/* Select Team - Hide if AI interview */}
                                {!isAIInterview && (
                                <div>
                                    <label style={{
                                        fontSize: '14px',
                                        fontWeight: '600',
                                        color: 'var(--text-2)',
                                        marginBottom: '10px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px'
                                    }}>
                                        Select Interview Team <span style={{ color: 'var(--danger-text)' }}>*</span>
                                    </label>
                                    <div style={{ position: 'relative' }}>
                                        <select
                                            value={selectedTeam}
                                            onChange={(e) => setSelectedTeam(e.target.value)}
                                            style={{
                                                width: '100%',
                                                padding: '12px 14px',
                                                fontSize: '14px',
                                                border: '1px solid var(--border)',
                                                borderRadius: '12px',
                                                background: 'var(--surface-2)',
                                                color: 'var(--text)',
                                                outline: 'none',
                                                appearance: 'none',
                                                cursor: 'pointer',
                                                transition: 'all 0.2s ease',
                                                paddingRight: '40px',
                                                fontWeight: '500'
                                            }}
                                            onFocus={(e) => {
                                                e.currentTarget.style.borderColor = 'var(--accent)';
                                                e.currentTarget.style.background = 'var(--surface)';
                                                e.currentTarget.style.boxShadow = 'var(--focus-ring)';
                                            }}
                                            onBlur={(e) => {
                                                e.currentTarget.style.borderColor = 'var(--border)';
                                                e.currentTarget.style.background = 'var(--surface-2)';
                                                e.currentTarget.style.boxShadow = 'none';
                                            }}
                                        >
                                            <option value="">-- Choose Interview Team --</option>
                                            {teams.map((team) => (
                                                <option key={team.team_id} value={team.team_name}>
                                                    {team.team_name}
                                                </option>
                                            ))}
                                        </select>
                                        <ChevronDown style={{
                                            position: 'absolute',
                                            right: '14px',
                                            top: '50%',
                                            transform: 'translateY(-50%)',
                                            width: '18px',
                                            height: '18px',
                                            color: 'var(--text-muted)',
                                            pointerEvents: 'none'
                                        }} />
                                    </div>
                                </div>
                                )}

                                {/* Interview Location - Hide if AI interview */}
                                {!isAIInterview && (
                                <div>
                                    <label style={{
                                        fontSize: '14px',
                                        fontWeight: '600',
                                        color: 'var(--text-2)',
                                        marginBottom: '10px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px'
                                    }}>
                                        Interview Location Type <span style={{ color: 'var(--danger-text)' }}>*</span>
                                    </label>
                                    <div style={{ position: 'relative' }}>
                                        <select
                                            value={selectedLocationType}
                                            onChange={(e) => setSelectedLocationType(e.target.value)}
                                            style={{
                                                width: '100%',
                                                padding: '12px 14px',
                                                fontSize: '14px',
                                                border: '1px solid var(--border)',
                                                borderRadius: '12px',
                                                background: 'var(--surface-2)',
                                                color: 'var(--text)',
                                                outline: 'none',
                                                appearance: 'none',
                                                cursor: 'pointer',
                                                transition: 'all 0.2s ease',
                                                paddingRight: '40px',
                                                fontWeight: '500'
                                            }}
                                            onFocus={(e) => {
                                                e.currentTarget.style.borderColor = 'var(--accent)';
                                                e.currentTarget.style.background = 'var(--surface)';
                                                e.currentTarget.style.boxShadow = 'var(--focus-ring)';
                                            }}
                                            onBlur={(e) => {
                                                e.currentTarget.style.borderColor = 'var(--border)';
                                                e.currentTarget.style.background = 'var(--surface-2)';
                                                e.currentTarget.style.boxShadow = 'none';
                                            }}
                                        >
                                            <option value="">-- Choose Location Type --</option>
                                            <option value="online">Online Interview</option>
                                            <option value="offline">Offline Interview</option>
                                        </select>
                                        <ChevronDown style={{
                                            position: 'absolute',
                                            right: '14px',
                                            top: '50%',
                                            transform: 'translateY(-50%)',
                                            width: '18px',
                                            height: '18px',
                                            color: 'var(--text-muted)',
                                            pointerEvents: 'none'
                                        }} />
                                    </div>
                                    {selectedLocationType === 'offline' && (
                                        <div style={{
                                            marginTop: '10px',
                                            padding: '12px 14px',
                                            background: 'var(--accent-soft)',
                                            border: '1px solid var(--accent-border)',
                                            borderRadius: '10px',
                                            display: 'flex',
                                            alignItems: 'flex-start',
                                            gap: '8px'
                                        }}>
                                            <IcInfo style={{ width: 16, height: 16, marginTop: '1px', color: 'var(--accent-text)', flexShrink: 0 }} />
                                            <p style={{
                                                fontSize: '13px',
                                                color: 'var(--accent-text)',
                                                margin: 0,
                                                lineHeight: '1.5',
                                                fontWeight: '500'
                                            }}>
                                                The interview location will be automatically fetched from your organization profile.
                                            </p>
                                        </div>
                                    )}
                                </div>
                                )}

                                {/* Inline error - same modal, above buttons */}
                                {scheduleFormError && (
                                    <div style={{
                                        margin: '0 24px',
                                        marginTop: '16px',
                                        padding: '14px 18px',
                                        background: 'var(--surface-2)',
                                        border: '1px solid var(--danger-border)',
                                        borderRadius: '12px',
                                        color: 'var(--danger-text)',
                                        fontSize: '14px',
                                        fontWeight: '500',
                                        display: 'flex',
                                        alignItems: 'flex-start',
                                        gap: '10px'
                                    }}>
                                        <X style={{ width: '18px', height: '18px', flexShrink: 0, marginTop: '1px' }} />
                                        <span style={{ flex: 1 }}>{scheduleFormError}</span>
                                        <button
                                            type="button"
                                            onClick={() => setScheduleFormError(null)}
                                            style={{
                                                padding: '2px',
                                                background: 'transparent',
                                                border: 'none',
                                                cursor: 'pointer',
                                                color: 'var(--danger-text)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center'
                                            }}
                                            aria-label="Dismiss"
                                        >
                                            <X style={{ width: '16px', height: '16px' }} />
                                        </button>
                                    </div>
                                )}

                                {/* Action Buttons */}
                                <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
                                    <button className="mj-btn mj-btn--secondary mj-btn--lg"
                                        onClick={() => {
                                            setShowScheduleForm(null);
                                            setScheduleFormError(null);
                                            setSelectedRound('');
                                            setSelectedTeam('');
                                            setSelectedLocationType('');
                                            setIsAIInterview(false);
                                        }}
                                        style={{
                                            flex: '1',
                                            padding: '14px 18px',
                                            fontSize: '14px',
                                            fontWeight: '600',
                                            color: 'var(--text-2)',
                                            background: 'var(--surface-3)',
                                            border: '1px solid var(--border)',
                                            borderRadius: '12px',
                                            cursor: 'pointer',
                                            transition: 'all 0.2s ease'
                                        }}
                                        onMouseEnter={(e) => {
                                            e.currentTarget.style.background = 'var(--surface-4)';
                                            e.currentTarget.style.borderColor = 'var(--border-strong)';
                                        }}
                                        onMouseLeave={(e) => {
                                            e.currentTarget.style.background = 'var(--surface-3)';
                                            e.currentTarget.style.borderColor = 'var(--border)';
                                        }}
                                    >
                                        Cancel
                                    </button>
                                    <button className="mj-btn mj-btn--accent mj-btn--lg"
                                        onClick={() => handleScheduleSubmit(showScheduleForm)}
                                        disabled={sendingInvite || !selectedRound || (!isAIInterview && (!selectedTeam || !selectedLocationType))}
                                        aria-busy={sendingInvite}
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '8px',
                                            opacity: sendingInvite ? 0.85 : 1,
                                            flex: '1',
                                            padding: '14px 18px',
                                            fontSize: '14px',
                                            fontWeight: '600',
                                            color: '#ffffff',
                                            background: (!selectedRound || (!isAIInterview && (!selectedTeam || !selectedLocationType))) 
                                                ? 'var(--border-strong)' 
                                                : 'var(--primary)',
                                            border: 'none',
                                            borderRadius: '12px',
                                            cursor: (!selectedRound || (!isAIInterview && (!selectedTeam || !selectedLocationType))) ? 'not-allowed' : 'pointer',
                                            transition: 'all 0.2s ease',
                                            boxShadow: (!selectedRound || (!isAIInterview && (!selectedTeam || !selectedLocationType))) 
                                                ? 'none' 
                                                : 'var(--shadow-sm)',
                                            letterSpacing: '0.3px'
                                        }}
                                        onMouseEnter={(e) => {
                                            const isValid = selectedRound && (isAIInterview || (selectedTeam && selectedLocationType));
                                            if (isValid) {
                                                e.currentTarget.style.transform = 'none';
                                                e.currentTarget.style.boxShadow = 'var(--shadow-md)';
                                            }
                                        }}
                                        onMouseLeave={(e) => {
                                            const isValid = selectedRound && (isAIInterview || (selectedTeam && selectedLocationType));
                                            if (isValid) {
                                                e.currentTarget.style.transform = 'none';
                                                e.currentTarget.style.boxShadow = 'var(--shadow-md)';
                                            }
                                        }}
                                    >
                                        {sendingInvite ? (
                                            <>
                                                <span aria-hidden="true" style={{ width: 16, height: 16, border: '2px solid rgba(255,255,255,0.45)', borderTopColor: '#ffffff', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.8s linear infinite' }} />
                                                Sending invitation...
                                            </>
                                        ) : 'Send Invitation'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {showReviewModal && selectedApplicant && (
                <div className="mj-overlay" style={{
                    position: 'fixed',
                    inset: 0,
                    background: 'rgba(15, 23, 42, 0.5)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 50
                }}>
                    <div className="mj-modal mj-modal--padded" style={{
                        background: 'var(--surface)',
                        borderRadius: '12px',
                        padding: '20px 24px',
                        width: 'min(420px, 90vw)',
                        boxShadow: 'var(--shadow-lg)',
                        display: 'grid',
                        gap: '12px'
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                            <div>
                                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 600, color: 'var(--text)' }}>Ask for decision review</h3>
                                <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
                                    Send {selectedApplicant.name}&apos;s profile to a reviewer to mark Selected / Rejected / Interview.
                                </p>
                            </div>
                            <button className="mj-icon-btn" aria-label="Close"
                                onClick={() => { setShowReviewModal(null); setReviewEmail(''); setSelectedApplicant(null); }}
                                style={{
                                    border: 'none',
                                    background: 'transparent',
                                    cursor: 'pointer',
                                    color: 'var(--text-subtle)',
                                    padding: '4px'
                                }}
                            >
                                <X style={{ width: '16px', height: '16px' }} />
                            </button>
                        </div>

                        <div style={{ fontSize: '13px', color: 'var(--text)', background: 'var(--surface-2)', borderRadius: '8px', padding: '10px 12px', border: '1px solid var(--border)' }}>
                            <div style={{ fontWeight: 600 }}>{selectedApplicant.name}</div>
                            <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{selectedApplicant.email}</div>
                        </div>

                        <label style={{ display: 'grid', gap: '6px', fontSize: '13px', color: 'var(--text)' }}>
                            Reviewer email
                            <input
                                type="email"
                                value={reviewEmail}
                                onChange={(e) => setReviewEmail(e.target.value)}
                                placeholder="reviewer@example.com"
                                style={{
                                    padding: '10px 12px',
                                    borderRadius: '8px',
                                    border: '1px solid var(--border)',
                                    fontSize: '13px',
                                    outline: 'none'
                                }}
                                onFocus={(e) => {
                                    e.currentTarget.style.borderColor = 'var(--accent)';
                                    e.currentTarget.style.boxShadow = 'var(--focus-ring)';
                                }}
                                onBlur={(e) => {
                                    e.currentTarget.style.borderColor = 'var(--border)';
                                    e.currentTarget.style.boxShadow = 'none';
                                }}
                            />
                        </label>

                        <button className="mj-btn mj-btn--accent mj-btn--lg"
                            onClick={submitReviewRequest}
                            disabled={sendingReview || !reviewEmail}
                            style={{
                                marginTop: '4px',
                                padding: '10px 14px',
                                borderRadius: '8px',
                                border: 'none',
                                background: sendingReview ? 'var(--primary)' : 'var(--primary)',
                                color: '#ffffff',
                                fontWeight: 600,
                                fontSize: '14px',
                                cursor: sendingReview || !reviewEmail ? 'not-allowed' : 'pointer',
                                opacity: sendingReview || !reviewEmail ? 0.8 : 1,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px'
                            }}
                        >
                            {sendingReview ? 'Sending review request...' : 'Send review request'}
                        </button>
                    </div>
                </div>
            )}

            {/* AI Interview Transcript Modal */}
            {showTranscriptModal && selectedTranscript && (
                <div className="mj-overlay" style={{
                    position: 'fixed',
                    inset: 0,
                    background: 'rgba(15, 23, 42, 0.7)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 60,
                    padding: '20px'
                }}
                onClick={() => setShowTranscriptModal(false)}>
                    <div className="mj-modal mj-modal--wide" style={{
                        background: 'var(--surface)',
                        borderRadius: 12,
                        width: 'min(900px, 95vw)',
                        maxHeight: '92vh',
                        overflow: 'hidden',
                        boxShadow: 'var(--shadow-lg)',
                        display: 'flex',
                        flexDirection: 'column'
                    }}
                    onClick={(e) => e.stopPropagation()}>
                        {/* Header */}
                        <div style={{
                            background: 'var(--surface-2)',
                            padding: '18px 22px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            borderBottom: '1px solid var(--border)'
                        }}>
                            <div>
                                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600, color: 'var(--text)' }}>
                                    AI Interview Transcript
                                </h3>
                                <p style={{ margin: '4px 0 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                                    <span>{selectedTranscript.applicant_name}</span>{selectedTranscript.round && <span className="mj-meta-sep" aria-hidden="true" />}<span>{selectedTranscript.round}</span>
                                </p>
                            </div>
                            <button className="mj-icon-btn" aria-label="Close"
                                onClick={() => setShowTranscriptModal(false)}
                                style={{
                                    background: 'var(--surface-4)',
                                    border: 'none',
                                    borderRadius: 999,
                                    padding: 8,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                }}
                            >
                                <X style={{ width: 18, height: 18, color: 'var(--text-2)' }} />
                            </button>
                        </div>

                        {/* LLM Evaluation: results view */}
                        {selectedTranscript.llm_evaluation && (
                            <div className="mj-eval-wrap">
                                <EvalResults ev={selectedTranscript.llm_evaluation} />
                            </div>
                        )}

                        {/* Scrollable: Transcript + Face/Eye Full Log */}
                        <div style={{
                            flex: 1,
                            overflowY: 'auto',
                            padding: 22,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 20
                        }}>
                            {selectedTranscript.face_eye_metrics && !selectedTranscript.face_eye_metrics.error && (() => {
                                const fm = selectedTranscript.face_eye_metrics;
                                const pct = (v: any) => (typeof v === 'number' ? `${Math.round(v)}%` : '-');
                                const sc = typeof fm.score === 'number' ? Math.round(fm.score) : null;
                                const good = sc !== null && sc >= 70, mid = sc !== null && sc >= 50 && sc < 70;
                                const multi = typeof fm.multiple_faces_pct === 'number' && fm.multiple_faces_pct > 2;
                                const away = typeof fm.no_face_pct === 'number' && fm.no_face_pct > 10;
                                const rows: [string, string, boolean][] = [
                                    ['Only one person on camera', pct(fm.single_face_pct), false],
                                    ['Another person / face seen', pct(fm.multiple_faces_pct), multi],
                                    ['No face on camera', pct(fm.no_face_pct), away],
                                    ['Eyes open', pct(fm.eye_open_pct), false],
                                    ['Facing the screen (head centered)', pct(fm.head_center_pct), false],
                                ];
                                return (
                                    <div data-testid="face-check-summary" style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 16, background: 'var(--surface)' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
                                            <div>
                                                <h4 className="mj-section-title" style={{ margin: 0 }}>Face &amp; attention check</h4>
                                                <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                                                    Camera analysis of the whole interview{fm.duration_sec ? ` (${Math.round(fm.duration_sec)} s of video)` : ''}{fm.calibrated ? ', calibrated' : ''}.
                                                </p>
                                            </div>
                                            {sc !== null && (
                                                <span style={{ fontSize: 14, fontWeight: 700, padding: '4px 12px', borderRadius: 999, whiteSpace: 'nowrap',
                                                    background: good ? 'var(--success-soft)' : mid ? 'var(--warning-soft)' : 'var(--danger-soft)',
                                                    color: good ? 'var(--success-text)' : mid ? 'var(--warning-text)' : 'var(--danger-text)' }}>
                                                    {sc}/100
                                                </span>
                                            )}
                                        </div>
                                        {(multi || away) && (
                                            <p style={{ margin: '0 0 10px', fontSize: 13, fontWeight: 600, color: 'var(--danger-text)' }}>
                                                {multi ? 'Another face was seen on camera during the interview. ' : ''}{away ? 'The candidate was off camera for part of the interview.' : ''}
                                            </p>
                                        )}
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '6px 20px' }}>
                                            {rows.map(([label, value, warn]) => (
                                                <div key={label} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 13, padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                                                    <span style={{ color: 'var(--text-2)' }}>{label}</span>
                                                    <strong style={{ color: warn ? 'var(--danger-text)' : 'var(--text)', fontWeight: 700 }}>{value}</strong>
                                                </div>
                                            ))}
                                        </div>
                                        {fm.suggestion && <p style={{ margin: '10px 0 0', fontSize: 13, color: 'var(--text-2)' }}><strong style={{ fontWeight: 700 }}>Note:</strong> {fm.suggestion}</p>}
                                        <p style={{ margin: '8px 0 0', fontSize: 12.5, color: 'var(--text-muted)' }}>The annotated video and the frame-by-frame log are further down.</p>
                                    </div>
                                );
                            })()}
                            {selectedTranscript.transcript && selectedTranscript.transcript.length > 0 ? (
                                <div className="mj-chat">
                                    <h4 className="mj-section-title">Transcript</h4>
                                    {selectedTranscript.transcript.map((msg: any, idx: number) => (
                                        <div key={idx} className="mj-msg" data-role={msg.role === 'assistant' ? 'ai' : 'candidate'}>
                                            <div className="mj-msg-avatar" aria-hidden="true">
                                                {msg.role === 'assistant' ? <IcBot style={{ width: 15, height: 15 }} /> : <IcUser style={{ width: 15, height: 15 }} />}
                                            </div>
                                            <div className="mj-msg-body">
                                                <div className="mj-msg-meta">
                                                    <span>{msg.role === 'assistant' ? 'AI Interviewer' : 'Candidate'}</span>
                                                    <span className="mj-msg-time">{new Date(msg.timestamp).toLocaleTimeString()}</span>
                                                </div>
                                                <div className="mj-msg-bubble">{msg.text}</div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div style={{
                                    textAlign: 'center',
                                    padding: '40px',
                                    color: 'var(--text-subtle)'
                                }}>
                                    No transcript available
                                </div>
                            )}

                            {/* Face & Eye Annotated Video + Full Log */}
                            {selectedTranscript.face_eye_metrics && !selectedTranscript.face_eye_metrics.error && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                    {(selectedTranscript.face_eye_metrics.annotated_video_url || selectedTranscript.camera_recording_path) && (() => {
                                        const videoUrl = presignedVideoUrl || getStorageUrl(selectedTranscript.face_eye_metrics.annotated_video_url || selectedTranscript.camera_recording_path);
                                        return (
                                        <div style={{ background: '#1e293b', borderRadius: '12px', overflow: 'hidden', border: '1px solid #334155' }}>
                                            <div style={{ padding: '10px 14px', background: 'var(--primary)', color: '#fff', fontWeight: 600, fontSize: '13px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                                <span>Face & Eye Annotated Video</span>
                                                {videoUrl && (
                                                <a href={videoUrl} target="_blank" rel="noopener noreferrer" download style={{ padding: '6px 12px', background: 'rgba(255,255,255,0.2)', color: '#fff', borderRadius: '8px', fontSize: '13px', fontWeight: 600, textDecoration: 'none' }}>
                                                    Open / Download Video
                                                </a>
                                                )}
                                            </div>
                                            <div style={{ padding: '12px' }}>
                                                {loadingPresignedVideo ? (
                                                    <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-subtle)', fontSize: '13px' }}>Loading video...</div>
                                                ) : videoUrl ? (
                                                    <>
                                                        <video
                                                            src={videoUrl}
                                                            controls
                                                            style={{ width: '100%', maxHeight: '360px', borderRadius: '8px' }}
                                                            playsInline
                                                        />
                                                        <p style={{ margin: '8px 0 0', fontSize: '13px', color: 'var(--text-subtle)' }}>
                                                            If the video doesn&apos;t play above, use the <a href={videoUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-text)' }}>Open / Download Video</a> link.
                                                        </p>
                                                    </>
                                                ) : null}
                                            </div>
                                        </div>
                                        );
                                    })()}
                                <div style={{
                                    background: '#0f172a',
                                    borderRadius: '12px',
                                    border: '1px solid #334155',
                                    overflow: 'hidden'
                                }}>
                                    <div style={{ padding: '12px 16px', background: 'var(--primary)', color: '#fff', fontWeight: 600, fontSize: '13px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span>Unified eye, face & person tracking log</span>
                                        {selectedTranscript.face_eye_metrics.full_log_file_url && (
                                            <a href={selectedTranscript.face_eye_metrics.full_log_file_url} target="_blank" rel="noopener noreferrer" style={{ color: '#5eead4', fontSize: '13px', textDecoration: 'none' }}>
                                                Download .txt
                                            </a>
                                        )}
                                    </div>
                                    <div style={{ maxHeight: '450px', overflowY: 'auto', overflowX: 'auto', padding: '16px' }}>
                                        {selectedTranscript.face_eye_metrics.full_log ? (
                                            <pre style={{
                                                margin: 0,
                                                fontSize: '13px',
                                                fontFamily: 'ui-monospace, monospace',
                                                color: '#e2e8f0',
                                                whiteSpace: 'pre',
                                                lineHeight: 1.4
                                            }}>
                                                {selectedTranscript.face_eye_metrics.full_log}
                                            </pre>
                                        ) : (
                                            <div style={{ fontSize: '13px', color: 'var(--text-subtle)' }}>No tracking log available (older recordings).</div>
                                        )}
                                    </div>
                                </div>
                                </div>
                            )}
                        </div>

                        {/* Footer */}
                        <div style={{
                            padding: '16px 24px',
                            borderTop: '1px solid var(--border)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            background: 'var(--surface-2)'
                        }}>
                            <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                                Session: {selectedTranscript.session_id}
                            </div>
                            <button className="mj-btn mj-btn--primary mj-btn--lg"
                                onClick={() => {
                                    const text = selectedTranscript.transcript
                                        .map((msg: any) => `[${new Date(msg.timestamp).toLocaleTimeString()}] ${msg.role === 'assistant' ? 'AI' : 'Candidate'}: ${msg.text}`)
                                        .join('\n\n');
                                    const blob = new Blob([text], { type: 'text/plain' });
                                    const url = URL.createObjectURL(blob);
                                    const a = document.createElement('a');
                                    a.href = url;
                                    a.download = `transcript_${selectedTranscript.session_id}.txt`;
                                    a.click();
                                    URL.revokeObjectURL(url);
                                }}
                                style={{
                                    padding: '10px 16px',
                                    background: 'var(--primary)',
                                    color: 'white',
                                    border: 'none',
                                    borderRadius: '8px',
                                    fontSize: '13px',
                                    fontWeight: '600',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px'
                                }}
                            >
                                Download Transcript
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {showBulkAdd && selectedJobId && (
                <BulkAddCandidatesModal
                    jobId={selectedJobId}
                    jobTitle={(() => { const j = ongoingJobs.find((x) => x.job_id === selectedJobId); return j ? `${j.role} · ${j.location}` : ''; })()}
                    onClose={() => setShowBulkAdd(false)}
                    onFinished={() => fetchApplicants(selectedJobId)}
                />
            )}

            {/* Add keyframe animations */}
            <style>{`
                @media (max-width: 860px) {
                    .mj-layout { flex-direction: column !important; padding: 16px !important; gap: 16px !important; }
                    .mj-sidebar { width: 100% !important; position: static !important; box-sizing: border-box; }
                    .mj-layout > main { width: 100%; }
                }
                @keyframes spin {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                }
                @keyframes slideDown {
                    from {
                        opacity: 0;
                        transform: translateY(-10px);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0);
                    }
                }
                @keyframes fadeIn {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }
                @keyframes slideUpFade {
                    from {
                        opacity: 0;
                        transform: translateY(20px) scale(0.95);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0) scale(1);
                    }
                }
            `}</style>
            </div>
        </>
    );
}

// Applicant Card Component
const ApplicantCard = ({
    applicant,
    onStatusChange,
    updatingStatus,
    formatDate,
    getStatusColor,
    viewMode = 'default',
    teams = [],
    showScheduleForm = false,
    onOpenScheduleForm,
    onCloseScheduleForm,
    selectedRound = '',
    selectedTeam = '',
    selectedLocationType = '',
    onRoundChange,
    onTeamChange,
    onLocationTypeChange,
    onSubmitSchedule
}: {
    applicant: Applicant;
    onStatusChange: (email: string, status: string) => void;
    updatingStatus: boolean;
    formatDate: (date: string) => string;
    getStatusColor: (status: string) => string;
    viewMode?: 'default' | 'conduct' | 'view_only';
    teams?: any[];
    showScheduleForm?: boolean;
    onOpenScheduleForm?: (email: string) => void;
    onCloseScheduleForm?: () => void;
    selectedRound?: string;
    selectedTeam?: string;
    selectedLocationType?: string;
    onRoundChange?: (round: string) => void;
    onTeamChange?: (team: string) => void;
    onLocationTypeChange?: (locationType: string) => void;
    onSubmitSchedule?: (email: string) => void;
}) => {
    const [showDetails, setShowDetails] = useState(false);
    const [showPreviousRounds, setShowPreviousRounds] = useState(false);
    const isConductMode = viewMode === 'conduct';
    const isViewOnly = viewMode === 'view_only';

    const statusOptions = [
        { value: 'decision_pending', label: 'Decision Pending' },
        { value: 'selected_for_interview', label: 'Selected for Interview' },
        { value: 'selected', label: 'Selected' },
        { value: 'rejected', label: 'Rejected' }
    ];

    if (isConductMode) {
        return (
            <div className="mj-cand">
                {/* Name/Email on Left, Buttons on Right - SAME LINE */}
                <div className="mj-cand-head" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
                    <div className="cand-id" style={{ flex: 1, minWidth: '160px', display: 'flex', alignItems: 'center', gap: 12 }}>
                        <span className="cand-avatar" aria-hidden="true">{initialsOf(applicant.name)}</span>
                        <div style={{ minWidth: 0, flex: 1 }}>
                            <h3 style={{ fontWeight: '600', color: 'var(--text)', fontSize: '15px', margin: '0 0 2px 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                <CandidateName jobId={applicant.job_id} email={applicant.email} name={applicant.name} /><span style={{ marginLeft: 8 }}><JdScoreBadge applicant={applicant} /></span>
                            </h3>
                            <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {applicant.email}
                            </p>
                        </div>
                    </div>

                    {/* Buttons on Right */}
                    <div className="mj-actions" style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0, flexWrap: 'wrap' }}>
                        {(applicant.resume_url || applicant.profile?.resume_url || applicant.additional_details || applicant.profile?.additional_details) && (
                            <button className="mj-btn mj-btn--secondary"
                                onClick={() => setShowDetails(!showDetails)}
                                style={{
                                    fontSize: '13px',
                                    color: 'var(--accent-text)',
                                    fontWeight: '500',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '4px',
                                    padding: '6px 12px',
                                    background: showDetails ? 'var(--accent-soft)' : 'var(--accent-soft)',
                                    border: `1px solid ${showDetails ? 'var(--accent-border)' : 'var(--accent-border)'}`,
                                    borderRadius: '6px',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease',
                                    whiteSpace: 'nowrap'
                                }}
                                onMouseEnter={(e) => e.currentTarget.style.background = 'var(--accent-soft)'}
                                onMouseLeave={(e) => e.currentTarget.style.background = showDetails ? 'var(--accent-soft)' : 'var(--accent-soft)'}
                            >
                                <ChevronDown className="mj-chev" data-open={showDetails ? 'true' : 'false'} style={{ width: 14, height: 14 }} /> Details
                            </button>
                        )}
                        {(applicant.status !== 'decision_pending' && applicant.status !== 'applied') && (
                            <button className="mj-btn mj-btn--secondary"
                                onClick={() => setShowPreviousRounds(!showPreviousRounds)}
                                disabled={!applicant.previous_rounds || applicant.previous_rounds.length === 0}
                                style={{
                                    fontSize: '13px',
                                    color: (!applicant.previous_rounds || applicant.previous_rounds.length === 0) ? 'var(--text-subtle)' : 'var(--text-2)',
                                    fontWeight: '500',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '4px',
                                    padding: '6px 12px',
                                    background: showPreviousRounds ? 'var(--surface-3)' : 'var(--surface)',
                                    border: '1px solid var(--border)',
                                    borderRadius: '6px',
                                    cursor: (!applicant.previous_rounds || applicant.previous_rounds.length === 0) ? 'not-allowed' : 'pointer',
                                    opacity: (!applicant.previous_rounds || applicant.previous_rounds.length === 0) ? 0.5 : 1,
                                    transition: 'all 0.15s ease',
                                    whiteSpace: 'nowrap'
                                }}
                                onMouseEnter={(e) => {
                                    if (applicant.previous_rounds && applicant.previous_rounds.length > 0) {
                                        e.currentTarget.style.background = 'var(--surface-4)';
                                    }
                                }}
                                onMouseLeave={(e) => {
                                    if (applicant.previous_rounds && applicant.previous_rounds.length > 0) {
                                        e.currentTarget.style.background = showPreviousRounds ? 'var(--surface-3)' : 'var(--surface)';
                                    }
                                }}
                            >
                                Rounds {applicant.previous_rounds && applicant.previous_rounds.length > 0 && `(${applicant.previous_rounds.length})`}
                            </button>
                        )}
                        {applicant.status === 'invitation_sent' ? (
                            <div style={{
                                fontSize: '13px',
                                color: 'var(--text-2)',
                                background: 'var(--surface-3)',
                                fontWeight: '500',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '4px',
                                borderRadius: '6px',
                                padding: '6px 12px',
                                border: '1px solid var(--border-strong)',
                                whiteSpace: 'nowrap'
                            }}>
                                <Calendar style={{ width: '13px', height: '13px' }} />
                                Invited
                            </div>
                        ) : (
                            <button className="mj-btn mj-btn--primary"
                                onClick={() => onOpenScheduleForm?.(applicant.email)}
                                style={{
                                    fontSize: '13px',
                                    color: '#ffffff',
                                    background: 'var(--primary)',
                                    fontWeight: '500',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '4px',
                                    borderRadius: '6px',
                                    padding: '6px 12px',
                                    border: 'none',
                                    cursor: 'pointer',
                                    boxShadow: 'var(--shadow-sm)',
                                    transition: 'all 0.15s ease',
                                    whiteSpace: 'nowrap'
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.background = 'var(--primary-hover)';
                                    e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.background = 'var(--primary)';
                                    e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                                }}
                            >
                                <Calendar style={{ width: '13px', height: '13px' }} />
                                Schedule
                            </button>
                        )}
                    </div>
                </div>

                {/* Details Section - Resume & AI Analysis */}
                {showDetails && (
                    <div className="mj-details" style={{
                        marginTop: '12px',
                        padding: '14px',
                        background: 'var(--surface-2)',
                        borderRadius: '10px',
                        border: '1px solid var(--border)',
                        fontSize: '13px'
                    }}>
                        {(applicant.resume_url || applicant.profile?.resume_url) && (
                            <div style={{ marginBottom: '12px', padding: '10px', background: 'var(--surface)', borderRadius: '8px', border: '1px solid var(--border)' }}>
                                <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <span style={{ fontWeight: '600', color: 'var(--text-2)' }}>Resume:</span>
                                    <a 
                                        href={getStorageUrl(applicant.resume_url || applicant.profile?.resume_url || '')} 
                                        target="_blank" 
                                        rel="noopener noreferrer" 
                                        style={{
                                            color: 'var(--accent-text)',
                                            textDecoration: 'none',
                                            fontWeight: '500',
                                            transition: 'all 0.15s ease'
                                        }}
                                        onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                                        onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                                    >
                                        View Resume
                                    </a>
                                </p>
                            </div>
                        )}
                        {(applicant.additional_details || applicant.profile?.additional_details) && (
                            <div style={{
                                marginBottom: '12px',
                                padding: '14px',
                                background: 'var(--accent-soft)',
                                borderRadius: '8px',
                                border: '1px solid var(--accent-border)',
                                maxHeight: '350px',
                                overflowY: 'auto'
                            }}>
                                <div className="mj-kv" style={{ fontSize: '13px', lineHeight: '1.8', color: 'var(--text-2)' }}>
                                    {(() => {
                                        const details = applicant.additional_details || applicant.profile?.additional_details || '';
                                        const lines = details.split('\n').filter((l: string) => l.trim());
                                        return lines.map((line: string, idx: number) => {
                                            const trimmed = line.trim();
                                            
                                            // Main section headers (no colon, all caps or title case without value)
                                            if (!trimmed.includes(':') || trimmed.match(/^[A-Z][a-z\s]+$/)) {
                                                return (
                                                    <p key={idx} style={{
                                                        fontWeight: '600',
                                                        color: 'var(--accent-text)',
                                                        fontSize: '13px',
                                                        margin: idx === 0 ? '0 0 12px 0' : '16px 0 12px 0',
                                                        textTransform: 'none',
                                                        letterSpacing: 0
                                                    }}>
                                                        {trimmed}
                                                    </p>
                                                );
                                            }
                                            
                                            // Key-value pairs
                                            const colonIndex = trimmed.indexOf(':');
                                            if (colonIndex > 0) {
                                                const key = trimmed.substring(0, colonIndex).trim();
                                                const value = trimmed.substring(colonIndex + 1).trim();
                                                
                                                return (
                                                    <div key={idx} style={{ marginBottom: '8px', paddingLeft: '0' }}>
                                                        <p style={{ margin: 0 }}>
                                                            <span style={{ 
                                                                fontWeight: '600', 
                                                                color: 'var(--accent-text)',
                                                                fontSize: '13px'
                                                            }}>
                                                                {key}:
                                                            </span>
                                                            <span style={{ 
                                                                marginLeft: '6px',
                                                                color: 'var(--text-2)'
                                                            }}>
                                                                {value}
                                                            </span>
                                                        </p>
                                                    </div>
                                                );
                                            }
                                            
                                            // Regular text
                                            return (
                                                <p key={idx} style={{ margin: '4px 0', color: 'var(--text-muted)' }}>
                                                    {trimmed}
                                                </p>
                                            );
                                        });
                                    })()}
                                </div>
                            </div>
                        )}
                        {applicant.applied_at && (
                            <div style={{ padding: '10px', background: 'var(--surface)', borderRadius: '8px', border: '1px solid var(--border)' }}>
                                <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>
                                    <span style={{ fontWeight: '600', color: 'var(--text-2)' }}>Applied:</span> {formatDate(applicant.applied_at)}
                                </p>
                            </div>
                        )}
                    </div>
                )}

                {/* Show ongoing rounds */}
                {applicant.ongoing_rounds && applicant.ongoing_rounds.length > 0 && (
                    <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <p style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-2)', margin: 0 }}>Ongoing Rounds:</p>
                        {applicant.ongoing_rounds.map((round: any, idx: number) => {
                            // Determine if this round is currently ongoing based on date/time
                            const roundDateTime = new Date(`${round.interview_date} ${round.interview_time}`);
                            const now = new Date();
                            const daysDiff = Math.floor((roundDateTime.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                            const isToday = daysDiff === 0 && roundDateTime.toDateString() === now.toDateString();
                            const isPast = roundDateTime < now;
                            
                            // Determine status badge
                            let statusBadge = { text: 'Scheduled', color: 'var(--accent-text)', bg: 'var(--accent-soft)' };
                            if (isToday) {
                                statusBadge = { text: 'Today', color: 'var(--danger-text)', bg: 'var(--danger-soft)' };
                            } else if (isPast && round.status !== 'completed') {
                                statusBadge = { text: 'Pending Feedback', color: 'var(--warning-text)', bg: 'var(--warning-soft)' };
                            } else if (round.status === 'completed' || round.scores) {
                                statusBadge = { text: 'Completed', color: 'var(--success-text)', bg: 'var(--success-soft)' };
                            } else if (daysDiff === 1) {
                                statusBadge = { text: 'Tomorrow', color: 'var(--accent-text)', bg: 'var(--accent-soft)' };
                            }
                            
                            return (
                                <div key={idx} className="mj-round" style={{
                                    background: round.scores || round.status === 'completed' 
                                        ? 'var(--success-soft)' 
                                        : isToday 
                                        ? 'var(--surface-2)'
                                        : 'var(--accent-soft)',
                                    border: round.scores || round.status === 'completed'
                                        ? '1px solid var(--success-border)'
                                        : isToday
                                        ? '1px solid var(--danger-border)'
                                        : '1px solid var(--accent-border)',
                                    borderRadius: '10px',
                                    padding: '14px',
                                    fontSize: '13px',
                                    boxShadow: 'var(--shadow-sm)',
                                    position: 'relative'
                                }}>
                                    {/* Status Badge */}
                                    <div style={{
                                        position: 'absolute',
                                        top: '10px',
                                        right: '10px',
                                        padding: '4px 10px',
                                        borderRadius: '12px',
                                        fontSize: '13px',
                                        fontWeight: '600',
                                        color: statusBadge.color,
                                        background: statusBadge.bg,
                                        border: "1px solid var(--border)"
                                    }}>
                                        {statusBadge.text}
                                    </div>
                                    
                                    <p style={{ fontWeight: '600', color: 'var(--text)', margin: '0 0 6px 0', paddingRight: '120px' }}>
                                        <span style={{ color: 'var(--accent-text)' }}>Round:</span> {round.round}
                                    </p>
                                    <p style={{ color: 'var(--text-2)', margin: '4px 0' }}>
                                        <span style={{ fontWeight: '600' }}>Interviewer:</span> {round.interviewer_name} ({round.interviewer_email})
                                    </p>
                                    <p style={{ color: 'var(--text-2)', margin: '4px 0' }}>
                                        <span style={{ fontWeight: '600' }}>Date:</span> {round.interview_date}
                                    </p>
                                    <p style={{ color: 'var(--text-2)', margin: '4px 0' }}>
                                        <span style={{ fontWeight: '600' }}>Time:</span> {round.interview_time}
                                    </p>
                                    {round.location_type && (
                                        <p style={{ color: 'var(--text-2)', margin: '4px 0' }}>
                                            <span style={{ fontWeight: '600' }}>Location Type:</span> {round.location_type === 'online' ? 'Online' : 'Offline'}
                                        </p>
                                    )}
                                    {round.location_type === 'online' && round.meeting_link && (
                                        <p style={{ color: 'var(--text-2)', margin: '4px 0' }}>
                                            <span style={{ fontWeight: '600' }}>Meeting:</span>{' '}
                                            <a href={round.meeting_link} target="_blank" rel="noopener noreferrer" style={{
                                                color: 'var(--accent-text)',
                                                textDecoration: 'none',
                                                wordBreak: 'break-all',
                                                transition: 'all 0.15s ease'
                                            }}
                                            onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                                            onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}>
                                                {round.meeting_link}
                                            </a>
                                        </p>
                                    )}
                                    {round.location_type === 'offline' && round.location && (
                                        <p style={{ color: 'var(--text-2)', margin: '4px 0' }}>
                                            <span style={{ fontWeight: '600' }}>Location:</span> {round.location}
                                        </p>
                                    )}
                                    
                                    {/* Show scores if available */}
                                    {round.scores && (
                                        <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--success-border)' }}>
                                            <p style={{ fontWeight: '600', color: 'var(--success-text)', margin: '0 0 8px 0', fontSize: '13px' }}>Interview Scores:</p>
                                            <ScoreBars scores={round.scores} />
                                            
                                            {/* Show comments if available */}
                                            {round.comments && (
                                                <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--success-border)' }}>
                                                    <p style={{ fontWeight: '600', color: 'var(--success-text)', margin: '0 0 8px 0', fontSize: '13px' }}>Comments:</p>
                                                    <p style={{ 
                                                        color: 'var(--text-2)', 
                                                        margin: 0, 
                                                        fontSize: '13px',
                                                        lineHeight: '1.5',
                                                        padding: '8px 12px',
                                                        background: 'var(--success-soft)',
                                                        borderRadius: '6px',
                                                        whiteSpace: 'pre-wrap',
                                                        wordBreak: 'break-word'
                                                    }}>
                                                        {round.comments}
                                                    </p>
                                                </div>
                                            )}
                                            
                                            {/* Show average score */}
                                            {(() => {
                                                const scores = Object.values(round.scores) as number[];
                                                const avg = (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1);
                                                return (
                                                    <p className="mj-avg" style={{ 
                                                        marginTop: '8px', 
                                                        padding: '6px 10px',
                                                        background: 'var(--success-soft)',
                                                        borderRadius: '6px',
                                                        color: 'var(--success-text)', 
                                                        fontWeight: '600',
                                                        fontSize: '13px',
                                                        margin: '8px 0 0 0'
                                                    }}>
                                                        Average Score: {avg}/5
                                                    </p>
                                                );
                                            })()}
                                        </div>
                                    )}
                                    
                                    {/* Show outcome if available */}
                                    {round.interview_outcome && (
                                        <p style={{ 
                                            marginTop: '8px', 
                                            padding: '6px 10px',
                                            background: round.interview_outcome === 'selected' || round.interview_outcome === 'proceed'
                                                ? 'var(--success-soft)' 
                                                : 'var(--danger-soft)',
                                            borderRadius: '6px',
                                            color: round.interview_outcome === 'selected' || round.interview_outcome === 'proceed'
                                                ? 'var(--success-text)' 
                                                : 'var(--danger-text)',
                                            fontWeight: '600',
                                            fontSize: '13px',
                                            margin: '8px 0 0 0'
                                        }}>
                                            <span style={{ fontWeight: '600' }}>Outcome:</span> {round.interview_outcome.toUpperCase()}
                                        </p>
                                    )}
                                    
                                    {/* Show candidate attendance if available */}
                                    {round.candidate_attended && (
                                        <p style={{ color: 'var(--text-2)', margin: '8px 0 0 0', fontSize: '13px' }}>
                                            <span style={{ fontWeight: '600' }}>Attended:</span> {round.candidate_attended}
                                        </p>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* Show previous rounds - Hide for decision pending status */}
                {showPreviousRounds && applicant.previous_rounds && applicant.previous_rounds.length > 0 && 
                 applicant.status !== 'decision_pending' && applicant.status !== 'applied' && (
                    <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <p style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-2)', margin: 0 }}>Previous Rounds:</p>
                        {applicant.previous_rounds.map((round: any, idx: number) => (
                            <div key={idx} className="mj-round" style={{
                                background: 'var(--surface-2)',
                                border: '1px solid var(--border)',
                                borderRadius: '10px',
                                padding: '14px',
                                fontSize: '13px',
                                boxShadow: 'var(--shadow-sm)'
                            }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                                    <p style={{ fontWeight: '600', color: 'var(--text)', margin: 0 }}>
                                        <span style={{ color: 'var(--text-muted)' }}>Round:</span> {round.round}
                                    </p>
                                    {round.type === 'ai_interview' && (
                                        <span style={{
                                            background: 'var(--success-soft)',
                                            color: 'var(--success-text)',
                                            padding: '4px 8px',
                                            borderRadius: '6px',
                                            fontSize: '13px',
                                            fontWeight: '600',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '4px'
                                        }}>
                                            AI Interview
                                        </span>
                                    )}
                                </div>
                                {!round.type || round.type !== 'ai_interview' ? (
                                    <p style={{ color: 'var(--text-2)', margin: '4px 0' }}>
                                        <span style={{ fontWeight: '600' }}>Interviewer:</span> {round.interviewer_name} ({round.interviewer_email})
                                    </p>
                                ) : (
                                    <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                        <button className="mj-btn mj-btn--secondary"
                                            onClick={async () => {
                                                const feedbackId = round.feedback_id;
                                                try {
                                                    console.log('Fetching transcript for feedback_id:', feedbackId);
                                                    const token = localStorage.getItem('access_token');
                                                    if (!token) {
                                                        alert('Please log in again');
                                                        window.location.href = '/auth';
                                                        return;
                                                    }
                                                    const res = await fetch(
                                                        `${API_BASE_URL}/api/interview-feedback/${feedbackId}`,
                                                        {
                                                            method: 'GET',
                                                            headers: {
                                                                'Authorization': `Bearer ${token}`,
                                                                'Content-Type': 'application/json'
                                                            }
                                                        }
                                                    );
                                                    if (res && res.ok) {
                                                        const data = await res.json();
                                                        console.log('Transcript data:', data);
                                                        console.log('Transcript array:', data.transcript);
                                                        // Use window object to bypass all React closure issues
                                                        (window as any).openTranscriptModal(data);
                                                    } else {
                                                        alert('Failed to load transcript. Status: ' + res.status);
                                                    }
                                                } catch (err) {
                                                    console.error('Error loading transcript:', err);
                                                    alert('Error: ' + (err instanceof Error ? err.message : 'Unknown error'));
                                                }
                                            }}
                                            style={{
                                                padding: '8px 12px',
                                                background: 'var(--primary)',
                                                color: 'white',
                                                border: 'none',
                                                borderRadius: '8px',
                                                fontSize: '13px',
                                                fontWeight: '600',
                                                cursor: 'pointer',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: '6px'
                                            }}
                                        >
                                            View Transcript
                                        </button>
                                        {round.recording_path && (
                                            <a className="mj-btn mj-btn--secondary"
                                                href={getStorageUrl(round.recording_path)}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                style={{
                                                    padding: '8px 12px',
                                                    background: 'var(--success-soft)',
                                                    color: 'var(--success-text)',
                                                    border: 'none',
                                                    borderRadius: '8px',
                                                    fontSize: '13px',
                                                    fontWeight: '600',
                                                    cursor: 'pointer',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    gap: '6px',
                                                    textDecoration: 'none'
                                                }}
                                            >
                                                Download Recording
                                            </a>
                                        )}
                                    </div>
                                )}
                                <p style={{ color: 'var(--text-2)', margin: '4px 0' }}>
                                    <span style={{ fontWeight: '600' }}>Date:</span> {round.interview_date}
                                </p>
                                <p style={{ color: 'var(--text-2)', margin: '4px 0' }}>
                                    <span style={{ fontWeight: '600' }}>Time:</span> {round.interview_time}
                                </p>
                                {/* Only show Attended and Outcome for non-AI interviews */}
                                {(!round.type || round.type !== 'ai_interview') && (
                                    <>
                                        <p style={{ color: 'var(--text-2)', margin: '4px 0' }}>
                                            <span style={{ fontWeight: '600' }}>Attended:</span> {round.candidate_attended}
                                        </p>
                                        <p style={{ color: 'var(--text-2)', margin: '4px 0' }}>
                                            <span style={{ fontWeight: '600' }}>Outcome:</span> {round.interview_outcome}
                                        </p>
                                    </>
                                )}
                                {round.scores && (
                                    <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border-strong)' }}>
                                        <p style={{ fontWeight: '600', color: 'var(--text)', margin: '0 0 8px 0', fontSize: '13px' }}>Scores:</p>
                                        <ScoreBars scores={round.scores} />
                                        {round.comments && (
                                            <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border-strong)' }}>
                                                <p style={{ fontWeight: '600', color: 'var(--text)', margin: '0 0 8px 0', fontSize: '13px' }}>Comments:</p>
                                                <p style={{ 
                                                    color: 'var(--text-2)', 
                                                    margin: 0, 
                                                    fontSize: '13px',
                                                    lineHeight: '1.5',
                                                    padding: '8px 12px',
                                                    background: 'var(--surface-2)',
                                                    borderRadius: '6px',
                                                    whiteSpace: 'pre-wrap',
                                                    wordBreak: 'break-word'
                                                }}>
                                                    {round.comments}
                                                </p>
                                            </div>
                                        )}
                                        {(() => {
                                            const scores = Object.values(round.scores) as number[];
                                            const avg = (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1);
                                            return (
                                                <p className="mj-avg" style={{ 
                                                    marginTop: '8px', 
                                                    padding: '6px 10px',
                                                    background: 'var(--surface-3)',
                                                    borderRadius: '6px',
                                                    color: 'var(--text-2)', 
                                                    fontWeight: '600',
                                                    fontSize: '13px',
                                                    margin: '8px 0 0 0'
                                                }}>
                                                    Average Score: {avg}/5
                                                </p>
                                            );
                                        })()}
                                    </div>
                                )}
                                {round.reason && (
                                    <p style={{ color: 'var(--text-2)', marginTop: '8px', margin: 0 }}>
                                        <span style={{ fontWeight: '600' }}>Reason:</span> {round.reason}
                                    </p>
                                )}
                            </div>
                        ))}
                    </div>
                )}

                {(!applicant.previous_rounds || applicant.previous_rounds.length === 0) && 
                 applicant.status !== 'decision_pending' && applicant.status !== 'applied' && showPreviousRounds && (
                    <p style={{ fontSize: '13px', color: 'var(--text-subtle)', marginTop: '8px', marginBottom: '0', fontStyle: 'italic' }}>
                        No previous rounds yet.
                    </p>
                )}
            </div>
        );
    }

    return (
        <div className="mj-cand mj-vo">
            <div className="mj-cand-head">
                <div className="cand-id" style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span className="cand-avatar" aria-hidden="true">{initialsOf(applicant.name)}</span>
                    <div style={{ minWidth: 0, flex: 1 }}>
                        <h3 className="mj-cand-name"><CandidateName jobId={applicant.job_id} email={applicant.email} name={applicant.name} /><span style={{ marginLeft: 8 }}><JdScoreBadge applicant={applicant} /></span></h3>
                        <p className="mj-cand-sub">
                            <span className="mj-cand-email">{applicant.email}</span>
                            <span className="mj-cand-applied">Applied: {formatDate(applicant.applied_at)}</span>
                        </p>
                    </div>
                </div>
                <span className="mj-pill mj-vo-status" data-status={applicant.status || 'applied'}>
                    {(applicant.status || 'applied').replace(/_/g, ' ').toLowerCase()}
                </span>
            </div>

            {/* Show ongoing rounds */}
            {applicant.ongoing_rounds && applicant.ongoing_rounds.length > 0 && (
                <div className="mj-rounds">
                    <p className="mj-section-title">Ongoing Rounds:</p>
                    {applicant.ongoing_rounds.map((round: any, idx: number) => (
                        <div key={idx} className="mj-round">
                            <p className="mj-round-title"><span>Round:</span> {round.round}</p>
                            <dl className="mj-dl">
                                <div><dt>Interviewer:</dt><dd>{round.interviewer_name} ({round.interviewer_email})</dd></div>
                                <div><dt>Date:</dt><dd>{round.interview_date}</dd></div>
                                <div><dt>Time:</dt><dd>{round.interview_time}</dd></div>
                                {round.location_type && (
                                    <div><dt>Location Type:</dt><dd>{round.location_type === 'online' ? 'Online' : 'Offline'}</dd></div>
                                )}
                                {round.location_type === 'online' && round.meeting_link && (
                                    <div><dt>Meeting:</dt><dd><a href={round.meeting_link} target="_blank" rel="noopener noreferrer" className="mj-link" style={{ wordBreak: 'break-all' }}>{round.meeting_link}</a></dd></div>
                                )}
                                {round.location_type === 'offline' && round.location && (
                                    <div><dt>Location:</dt><dd>{round.location}</dd></div>
                                )}
                            </dl>
                        </div>
                    ))}
                </div>
            )}

            {/* Status Dropdown - Only show if not in view-only mode and not in ongoing rounds */}
            {!isViewOnly && applicant.status !== 'processing' && (
                <div className="mj-status" style={{ marginTop: 12 }}>
                    <select
                        value={applicant.status || 'decision_pending'}
                        onChange={(e) => onStatusChange(applicant.email, e.target.value)}
                        disabled={updatingStatus}
                    >
                        {statusOptions.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>
                    {updatingStatus && (
                        <div className="mj-spinner"></div>
                    )}
                </div>
            )}

            {((applicant.previous_rounds && applicant.previous_rounds.length > 0 && applicant.status !== 'decision_pending' && applicant.status !== 'applied') || (applicant.resume_url || applicant.additional_details || applicant.profile?.additional_details) || (applicant.resume_url || applicant.profile?.resume_url)) && (
                <div className="mj-vo-actions">
                    {/* Previous Rounds Toggle - Hide for decision pending status */}
                    {applicant.previous_rounds && applicant.previous_rounds.length > 0 && 
                     applicant.status !== 'decision_pending' && applicant.status !== 'applied' && (
                        <button
                            onClick={() => setShowPreviousRounds(!showPreviousRounds)}
                            className="mj-btn mj-btn--secondary"
                            aria-expanded={showPreviousRounds}
                        >
                            <UserCheck style={{ width: 14, height: 14 }} />
                            {showPreviousRounds ? 'Hide' : 'View'} Previous Rounds ({applicant.previous_rounds.length})
                        </button>
                    )}
                    {/* View Details Button */}
                    {(applicant.resume_url || applicant.additional_details || applicant.profile?.additional_details) && (
                        <button
                            onClick={() => setShowDetails(!showDetails)}
                            className="mj-btn mj-btn--secondary"
                            aria-expanded={showDetails}
                        >
                            <FileText style={{ width: 14, height: 14 }} />
                            {showDetails ? 'Hide' : 'View'} Details
                        </button>
                    )}
                    {/* Resume Link */}
                    {(applicant.resume_url || applicant.profile?.resume_url) && (
                        <a
                            href={getStorageUrl(applicant.resume_url || applicant.profile?.resume_url || '')}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mj-btn mj-btn--ghost"
                        >
                            <Download style={{ width: 14, height: 14 }} />
                            View Resume
                        </a>
                    )}
                </div>
            )}

            {/* Show previous rounds */}
            {showPreviousRounds && applicant.previous_rounds && applicant.previous_rounds.length > 0 && (
                <div className="mj-rounds">
                    <p className="mj-section-title">Previous Rounds:</p>
                    {applicant.previous_rounds.map((round: any, idx: number) => (
                        <div key={idx} className="mj-round">
                            <p className="mj-round-title"><span>Round:</span> {round.round}</p>
                            <dl className="mj-dl">
                                <div><dt>Interviewer:</dt><dd>{round.interviewer_name} ({round.interviewer_email})</dd></div>
                                <div><dt>Date:</dt><dd>{round.interview_date}</dd></div>
                                <div><dt>Time:</dt><dd>{round.interview_time}</dd></div>
                                {round.location_type && (
                                    <div><dt>Location Type:</dt><dd>{round.location_type === 'online' ? 'Online' : 'Offline'}</dd></div>
                                )}
                                {round.location_type === 'online' && round.meeting_link && (
                                    <div><dt>Meeting:</dt><dd><a href={round.meeting_link} target="_blank" rel="noopener noreferrer" className="mj-link" style={{ wordBreak: 'break-all' }}>{round.meeting_link}</a></dd></div>
                                )}
                                {round.location_type === 'offline' && round.location && (
                                    <div><dt>Location:</dt><dd>{round.location}</dd></div>
                                )}
                                <div><dt>Attended:</dt><dd>{round.candidate_attended}</dd></div>
                                <div><dt>Outcome:</dt><dd>{round.interview_outcome}</dd></div>
                            </dl>
                            {round.scores && (
                                <div className="mj-feedback">
                                    <p className="mj-feedback-title">Scores:</p>
                                    <ScoreBars scores={round.scores} />
                                </div>
                            )}
                            {round.reason && (
                                <p className="mj-reason"><span>Reason:</span> {round.reason}</p>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* Additional Details */}
            {showDetails && (applicant.additional_details || applicant.profile?.additional_details) && (
                <div className="mj-details">
                    <h4 className="mj-section-title">AI Comparison Details</h4>
                    <div className="mj-pre">
                        {applicant.additional_details || applicant.profile?.additional_details}
                    </div>
                </div>
            )}
        </div>
    );
};

