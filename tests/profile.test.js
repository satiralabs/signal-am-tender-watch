'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const head = src.slice(0, src.indexOf('const BUYERS'));
const start = src.indexOf('function normalizeProfile');
const end = src.indexOf('function loadProfile');
const normalizeProfile = eval(head + src.slice(start, end) + '; normalizeProfile');

test('saved profile keeps valid categories, region and ceiling', () => {
  assert.deepStrictEqual(
    normalizeProfile({ cats: ['Catering', 'Nope'], region: 'Oromia', ceiling: 75000.6 }),
    { cats: ['Catering'], region: 'Oromia', ceiling: 75001 });
});

test('broken saved profile falls back to the starter profile', () => {
  assert.deepStrictEqual(normalizeProfile(null),
    { cats: ['Office supplies', 'IT equipment'], region: 'Addis Ababa', ceiling: 100000 });
  assert.deepStrictEqual(normalizeProfile({ cats: [], region: 'Mars', ceiling: -5 }),
    { cats: ['Office supplies', 'IT equipment'], region: 'Addis Ababa', ceiling: 100000 });
});
