// Wipes the local Firebase emulators and fills them with test accounts and shifts.
// Only talks to 127.0.0.1. Run: node scripts/seed-emulators.mjs
// Test accounts (emulator only):
//   worker@example.test   / emulator-test-pw   approved worker
//   admin@example.test    / emulator-test-pw   approved, in AdminUsers
//   stranger@example.test / emulator-test-pw   signed up but not approved
const project = 'triplea-63044'
const authUrl = 'http://127.0.0.1:9199'
const dbUrl = `http://127.0.0.1:8181/v1/projects/${project}/databases/(default)/documents`
const password = 'emulator-test-pw'
const users = [
  { email: 'worker@example.test', name: 'Test Worker', approved: true },
  { email: 'admin@example.test', name: 'Test Admin', approved: true },
  { email: 'stranger@example.test', name: 'Test Stranger', approved: false }
]

const call = async (method, url, body, headers = {}) => {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json', ...headers }, body: body && JSON.stringify(body) })
  if (!res.ok) throw new Error(`${method} ${url} -> ${res.status} ${await res.text()}`)
  return res.json()
}

const toValue = (v) => typeof v === 'string'
  ? { stringValue: v }
  : typeof v === 'boolean'
    ? { booleanValue: v }
    : { mapValue: { fields: toFields(v) } }
const toFields = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, toValue(v)]))
const setDoc = (path, data) => call('PATCH', `${dbUrl}/${path}`, { fields: toFields(data) }, { Authorization: 'Bearer owner' })

const dateKey = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return dateKey(d) }

await call('DELETE', `${authUrl}/emulator/v1/projects/${project}/accounts`)
await call('DELETE', `http://127.0.0.1:8181/emulator/v1/projects/${project}/databases/(default)/documents`)

for (const user of users) {
  const { idToken } = await call('POST', `${authUrl}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`, { email: user.email, password, returnSecureToken: true })
  await call('POST', `${authUrl}/identitytoolkit.googleapis.com/v1/accounts:update?key=fake`, { idToken, displayName: user.name })
  if (user.approved) await setDoc(`ApprovedWorkers/${user.email}`, { note: 'emulator test account' })
}
await setDoc('Data/AdminUsers', { 'Test Admin': true })
// A shift crossing noon (9:00 AM - 12:30 PM = 3.5 hours) two days ago, and a short one today
await setDoc(`HoursWorked/${daysAgo(2)}`, {
  'Test Worker': { 0: { starttime: '9:00', startampm: 'AM', startlocation: 'Test St', finishtime: '12:30', finishampm: 'PM', finishlocation: 'Test St' } }
})
await setDoc(`HoursWorked/${daysAgo(0)}`, {
  'Test Worker': { 0: { starttime: '8:00', startampm: 'AM', startlocation: 'Test St', finishtime: '9:15', finishampm: 'AM', finishlocation: 'Test St' } }
})
console.log('Seeded emulators: 3 accounts, 2 approved, 2 days of shifts')
