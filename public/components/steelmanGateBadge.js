// Gate status badge with checker confirmation caption.
export function gateBadgeHtml(persona, status) {
  if (!status || status.attempts === 0) return '<span class="gate-pill gate-pending">STEELMAN : NOT ATTEMPTED</span>';
  if (status.accepted) return '<span class="gate-pill gate-ok">STEELMAN ACCEPTED : THE FLOOR IS YOURS</span><div class="gate-caption">Confirmed by the Steelman Checker on behalf of the opponent</div>';
  if (status.penalty) return '<span class="gate-pill gate-bad">STEELMAN : NOT ACCEPTED, PENALTY APPLIED</span>';
  return '<span class="gate-pill gate-bad">STEELMAN : ATTEMPT ' + status.attempts + ' REJECTED, RETRYING</span>';
}
export function steelmanStatusText(status) {
  if (!status || status.attempts === 0) return 'Steelman: not attempted';
  if (status.accepted) return 'Steelman: accepted';
  if (status.penalty) return 'Steelman: not accepted, penalty applied';
  return 'Steelman: attempt ' + status.attempts + ' rejected, retrying';
}
