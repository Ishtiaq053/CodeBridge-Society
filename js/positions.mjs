/**
 * Society positions in seniority order. Shared by the admin form, the server
 * validation and the public team layout, so edit the list only here.
 */
export const POSITIONS = Object.freeze([
  'President',
  'Vice President',
  'General Secretary',
  'External General Secretary',
  'Joint Secretary',
  'Director of External Affairs',
  'Finance Secretary',
  'Technical Lead',
  'Media Lead',
  'Event Coordinator',
  'Core Member',
]);

/** Lower is more senior. Unknown positions sort after every known one. */
export function positionRank(role) {
  const index = POSITIONS.indexOf(role);
  return index === -1 ? POSITIONS.length : index;
}
