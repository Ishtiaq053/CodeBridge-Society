import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanRecord, resources } from '../netlify/lib/content.mjs';

const project = { title: 'App', description: 'Text', completed_on: '2025-05-01' };
const member = { full_name: 'A Student', role: 'President' };
const event = { title: 'Seminar', description: 'Text', event_date: '2027-01-10', published: true };
const order = (resource, rows, key) => [...rows].sort(resources[resource].compare).map(row => row[key]);

test('projects are arranged oldest first, using the added date when no completion date exists', () => {
  const rows = [
    { title: 'new', completed_on: '2026-03-01', created_at: '2026-03-02T00:00:00Z' },
    { title: 'undated', completed_on: null, created_at: '2025-06-01T09:00:00Z' },
    { title: 'old', completed_on: '2024-01-01', created_at: '2026-12-01T00:00:00Z' },
  ];
  assert.deepEqual(order('projects', rows, 'title'), ['old', 'undated', 'new']);
});

test('members are arranged by position, then by earliest year joined', () => {
  const created_at = '2026-01-01T00:00:00Z';
  const rows = [
    { full_name: 'core new', role: 'Core Member', joined_year: 2026, created_at },
    { full_name: 'gs', role: 'General Secretary', joined_year: 2026, created_at },
    { full_name: 'core undated', role: 'Core Member', joined_year: null, created_at },
    { full_name: 'core old', role: 'Core Member', joined_year: 2023, created_at },
    { full_name: 'vp', role: 'Vice President', joined_year: 2026, created_at },
    { full_name: 'president', role: 'President', joined_year: 2026, created_at },
  ];
  assert.deepEqual(order('members', rows, 'full_name'), ['president', 'vp', 'gs', 'core old', 'core new', 'core undated']);
});

test('project dates must exist, be real and not be in the future', () => {
  assert.equal(cleanRecord('projects', project).completed_on, '2025-05-01');
  for (const completed_on of [undefined, null, '', '2025-02-30', '01/05/2025', '2999-01-01', 20250501]) {
    assert.throws(() => cleanRecord('projects', { ...project, completed_on }), /Completion date/, String(completed_on));
  }
});

test('events may be in the future but need a date', () => {
  assert.equal(cleanRecord('events', event).event_date, '2027-01-10');
  assert.throws(() => cleanRecord('events', { ...event, event_date: null }), /Event date is required/);
});

test('members need a listed position and a sensible year', () => {
  assert.equal(cleanRecord('members', member).role, 'President');
  assert.throws(() => cleanRecord('members', { ...member, role: 'King' }), /position/);
  assert.throws(() => cleanRecord('members', { ...member, joined_year: 1999 }), /Year joined/);
});

test('unexpected fields, unsafe links and foreign pictures are rejected', () => {
  assert.throws(() => cleanRecord('projects', { ...project, id: 'x' }), /Unexpected field/);
  assert.throws(() => cleanRecord('projects', { ...project, project_url: 'javascript:alert(1)' }), /HTTPS/);
  assert.throws(() => cleanRecord('projects', { ...project, image_path: '../secret.jpg' }), /picture/);
  assert.throws(() => cleanRecord('projects', { ...project, image_path: 'https://evil.example/a.jpg' }), /picture/);
  for (const input of [null, [], 'text']) assert.throws(() => cleanRecord('projects', input), /not valid/);
});
