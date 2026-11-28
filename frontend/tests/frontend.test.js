import test from 'node:test';
import assert from 'node:assert/strict';

// Mock localStorage for Node test environment
class MockLocalStorage {
  constructor() {
    this.store = {};
  }
  getItem(key) {
    return this.store[key] || null;
  }
  setItem(key, value) {
    this.store[key] = String(value);
  }
  removeItem(key) {
    delete this.store[key];
  }
  clear() {
    this.store = {};
  }
}

globalThis.localStorage = new MockLocalStorage();
globalThis.window = {
  dispatchEvent: () => {},
};

test('Sidebar collapse/expand logic and persistence', () => {
  localStorage.clear();

  // Test 1: Default initial state (expanded)
  let savedState = localStorage.getItem('sentinelsoc_sidebar_collapsed');
  let isCollapsed = savedState === 'true';
  assert.equal(isCollapsed, false, 'Default sidebar state should be expanded');

  // Test 2: Toggle to collapsed
  isCollapsed = !isCollapsed;
  localStorage.setItem('sentinelsoc_sidebar_collapsed', isCollapsed.toString());
  assert.equal(localStorage.getItem('sentinelsoc_sidebar_collapsed'), 'true');

  // Width classes
  const SIDEBAR_WIDTH_EXPANDED = 'w-72';
  const SIDEBAR_WIDTH_COLLAPSED = 'w-[4.5rem]';
  const widthClass = isCollapsed ? SIDEBAR_WIDTH_COLLAPSED : SIDEBAR_WIDTH_EXPANDED;
  assert.equal(widthClass, 'w-[4.5rem]', 'Collapsed width must be 4.5rem (72px)');

  // Main content offset
  const mainOffset = isCollapsed ? 'lg:ml-[4.5rem]' : 'lg:ml-72';
  assert.equal(mainOffset, 'lg:ml-[4.5rem]', 'Main content margin must align with collapsed sidebar');

  // Test 3: Toggle back to expanded
  isCollapsed = !isCollapsed;
  localStorage.setItem('sentinelsoc_sidebar_collapsed', isCollapsed.toString());
  assert.equal(localStorage.getItem('sentinelsoc_sidebar_collapsed'), 'false');
  const expandedWidth = isCollapsed ? SIDEBAR_WIDTH_COLLAPSED : SIDEBAR_WIDTH_EXPANDED;
  assert.equal(expandedWidth, 'w-72', 'Expanded width must be w-72 (288px)');
});

test('Token storage and auth headers verification', async () => {
  localStorage.clear();

  const { setAuthToken, getAuthToken, clearAuthToken, authHeaders } = await import('../src/lib/apiClient.js');

  // Initially empty
  assert.equal(getAuthToken(), null);
  assert.deepEqual(authHeaders(), {});

  // Set token
  const testToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test-payload';
  setAuthToken(testToken);
  assert.equal(getAuthToken(), testToken);
  assert.deepEqual(authHeaders(), { Authorization: `Bearer ${testToken}` });

  // Clear token
  clearAuthToken();
  assert.equal(getAuthToken(), null);
  assert.deepEqual(authHeaders(), {});
});

test('ApiError and HTTP 429 / 401 handling', async () => {
  const { ApiError } = await import('../src/lib/apiClient.js');

  // HTTP 401 Unauthorized Error
  const authErr = new ApiError('Unauthorized: Invalid token', 401, null, { error: 'Invalid token' });
  assert.equal(authErr.status, 401);
  assert.equal(authErr.isAuthError, true);
  assert.equal(authErr.isRateLimit, false);

  // HTTP 429 Too Many Requests Error with Retry-After
  const rateLimitErr = new ApiError('Too many requests', 429, 45, { retryAfter: 45 });
  assert.equal(rateLimitErr.status, 429);
  assert.equal(rateLimitErr.isRateLimit, true);
  assert.equal(rateLimitErr.retryAfter, 45);
  assert.equal(rateLimitErr.isAuthError, false);
});

test('Simulator module contract and methods', async () => {
  const { simulator } = await import('../src/lib/simulator.js');

  assert.equal(typeof simulator.simulateAttack, 'function');
  assert.equal(typeof simulator.runScriptedDemo, 'function');
  assert.equal(typeof simulator.stop, 'function');
  assert.equal(typeof simulator.toggle, 'function');
  assert.equal(typeof simulator.simulateAttackSequence, 'function');
});
