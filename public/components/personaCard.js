import { gateBadgeHtml } from './steelmanGateBadge.js';
export function personaCardHtml(persona, status, sideClass) {
  return '<div class="persona-card ' + sideClass + '"><div class="persona-name">' + esc(persona.displayName) + '</div><div class="persona-role">' + esc(persona.roleLabel) + '</div><p class="persona-stance">' + esc(persona.stance) + '</p><div class="persona-gate">' + gateBadgeHtml(persona, status) + '</div></div>';
}
export function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
