import { POSITIONS, positionRank } from '../../js/positions.mjs';
import { InvalidRequest } from './shared.mjs';

const imageName = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.jpg$/;
const HOUR = 60 * 60 * 1000;

function text(label, max, { required = false } = {}) {
  return value => {
    if (value === undefined || value === null) value = '';
    if (typeof value !== 'string') throw new InvalidRequest(`${label} must be text.`);
    const trimmed = value.trim();
    if (required && !trimmed) throw new InvalidRequest(`${label} is required.`);
    if (trimmed.length > max) throw new InvalidRequest(`${label} must be ${max} characters or fewer.`);
    return trimmed;
  };
}

function date(label, { required = false, past = false } = {}) {
  return value => {
    if (value === undefined || value === null || value === '') {
      if (required) throw new InvalidRequest(`${label} is required.`);
      return null;
    }
    const parsed = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : null;
    if (!parsed || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value || value < '2000-01-01') {
      throw new InvalidRequest(`${label} must be a valid date.`);
    }
    // UTC+14 is the furthest-ahead time zone, so "today" is accepted everywhere.
    if (past && value > new Date(Date.now() + 14 * HOUR).toISOString().slice(0, 10)) {
      throw new InvalidRequest(`${label} cannot be in the future.`);
    }
    return value;
  };
}

function flag(label) {
  return value => {
    if (typeof value !== 'boolean') throw new InvalidRequest(`${label} must be on or off.`);
    return value;
  };
}

function httpsUrl(label) {
  const asText = text(label, 500);
  return value => {
    const url = asText(value);
    if (url && (!/^https:\/\//i.test(url) || !URL.canParse(url))) throw new InvalidRequest(`${label} must be a valid HTTPS address.`);
    return url;
  };
}

function image(value) {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value !== 'string' || !imageName.test(value)) throw new InvalidRequest('The picture is not valid. Upload it again.');
  return value;
}

function position(value) {
  if (!POSITIONS.includes(value)) throw new InvalidRequest('Choose a position from the list.');
  return value;
}

function joinedYear(value) {
  if (value === undefined || value === null) return null;
  if (!Number.isInteger(value) || value < 2000 || value > new Date().getFullYear()) {
    throw new InvalidRequest('Year joined must be between 2000 and this year.');
  }
  return value;
}

const newestCreated = (a, b) => String(b.created_at).localeCompare(String(a.created_at));
const oldestCreated = (a, b) => -newestCreated(a, b);
// Projects saved before completion dates were mandatory fall back to the day they were added.
const projectDate = row => row.completed_on || String(row.created_at).slice(0, 10);

export const resources = {
  announcements: {
    publishable: true,
    fields: { title: text('Title', 160, { required: true }), body: text('Announcement', 5000, { required: true }), published_on: date('Publish date'), published: flag('Visibility') },
    compare: newestCreated,
  },
  events: {
    publishable: true,
    images: true,
    fields: { title: text('Event name', 160, { required: true }), description: text('Description', 5000, { required: true }), event_date: date('Event date', { required: true }), location: text('Location', 160), image_path: image, published: flag('Visibility') },
    compare: (a, b) => String(b.event_date).localeCompare(String(a.event_date)) || newestCreated(a, b),
  },
  achievements: {
    fields: { title: text('Achievement', 160, { required: true }), description: text('Description', 5000, { required: true }), achieved_on: date('Date achieved') },
    compare: newestCreated,
  },
  projects: {
    images: true,
    fields: { title: text('Project title', 160, { required: true }), description: text('Description', 5000, { required: true }), members: text('Member names', 500), project_url: httpsUrl('Project link'), completed_on: date('Completion date', { required: true, past: true }), image_path: image },
    // Oldest project first.
    compare: (a, b) => projectDate(a).localeCompare(projectDate(b)) || oldestCreated(a, b),
  },
  members: {
    images: true,
    fields: { full_name: text('Full name', 120, { required: true }), role: position, bio: text('Short biography', 2000), joined_year: joinedYear, image_path: image },
    // Most senior position first, then the longest-serving member.
    compare: (a, b) => positionRank(a.role) - positionRank(b.role) || (a.joined_year ?? 9999) - (b.joined_year ?? 9999) || oldestCreated(a, b),
  },
};

/** Returns a complete, normalised row, or throws InvalidRequest with a message safe to show. */
export function cleanRecord(resource, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new InvalidRequest('The request is not valid.');
  const { fields } = resources[resource];
  if (Object.keys(input).some(key => !Object.hasOwn(fields, key))) throw new InvalidRequest('Unexpected field in request.');
  return Object.fromEntries(Object.entries(fields).map(([key, clean]) => [key, clean(input[key])]));
}
