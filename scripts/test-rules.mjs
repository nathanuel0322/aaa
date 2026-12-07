// Tests firestore.rules in the Firestore emulator (20 cases: signed out, unapproved, approved, AdminUsers).
// Needs @firebase/rules-unit-testing, firebase and firebase-tools@13 installed in a scratch folder (not in package.json: lockfile rule).
// From that folder, with a firebase.json whose firestore emulator port is 8181:
//   npx firebase emulators:exec --only firestore --project demo-aaa-rules "node test-rules.mjs <path to firestore.rules>"
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { doc, getDoc, setDoc, getDocs, collection } from 'firebase/firestore'

const env = await initializeTestEnvironment({
  projectId: 'demo-aaa-rules',
  firestore: { rules: readFileSync(process.argv[2], 'utf8'), host: '127.0.0.1', port: 8181 }
})
await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore()
  await setDoc(doc(db, 'ApprovedWorkers/alice@x.com'), { name: 'Alice' })
  await setDoc(doc(db, 'ApprovedWorkers/bob@x.com'), { name: 'Bob' })
  await setDoc(doc(db, 'HoursWorked/2026-12-06'), { Alice: { 0: { starttime: '9:00' } } })
  await setDoc(doc(db, 'Data/HoursWorked'), { '2022-09-24': {} })
  await setDoc(doc(db, 'Data/AdminUsers'), { Boss: true })
})

const anon = env.unauthenticatedContext().firestore()
const stranger = env.authenticatedContext('u-eve', { email: 'eve@x.com' }).firestore()
const alice = env.authenticatedContext('u-alice', { email: 'Alice@X.com' }).firestore()
const noEmail = env.authenticatedContext('u-anon').firestore()
const shift = { Alice: { 1: { finishtime: '5:00' } } }

const cases = [
  ['signed out: read day', assertFails(getDoc(doc(anon, 'HoursWorked/2026-12-06')))],
  ['signed out: write day', assertFails(setDoc(doc(anon, 'HoursWorked/2026-12-06'), shift, { merge: true }))],
  ['signed out: read old doc', assertFails(getDoc(doc(anon, 'Data/HoursWorked')))],
  ['not approved: read day', assertFails(getDoc(doc(stranger, 'HoursWorked/2026-12-06')))],
  ['not approved: write day', assertFails(setDoc(doc(stranger, 'HoursWorked/2026-12-06'), shift, { merge: true }))],
  ['not approved: write old doc', assertFails(setDoc(doc(stranger, 'Data/HoursWorked'), {}, { merge: true }))],
  ['not approved: read own (missing) entry', assertSucceeds(getDoc(doc(stranger, 'ApprovedWorkers/eve@x.com')))],
  ['no email claim: read day', assertFails(getDoc(doc(noEmail, 'HoursWorked/2026-12-06')))],
  ['approved (mixed case): read day', assertSucceeds(getDoc(doc(alice, 'HoursWorked/2026-12-06')))],
  ['approved: write day', assertSucceeds(setDoc(doc(alice, 'HoursWorked/2026-12-07'), shift, { merge: true }))],
  ['approved: read old doc', assertSucceeds(getDoc(doc(alice, 'Data/HoursWorked')))],
  ['approved: write old doc', assertSucceeds(setDoc(doc(alice, 'Data/HoursWorked'), { x: 1 }, { merge: true }))],
  ['approved: week range query', assertSucceeds(getDocs(collection(alice, 'HoursWorked')))],
  ['approved: read own entry', assertSucceeds(getDoc(doc(alice, 'ApprovedWorkers/alice@x.com')))],
  ['approved: read other entry', assertFails(getDoc(doc(alice, 'ApprovedWorkers/bob@x.com')))],
  ['approved: list entries', assertFails(getDocs(collection(alice, 'ApprovedWorkers')))],
  ['approved: add entry', assertFails(setDoc(doc(alice, 'ApprovedWorkers/eve@x.com'), { name: 'Eve' }))],
  ['signed out: read AdminUsers', assertSucceeds(getDoc(doc(anon, 'Data/AdminUsers')))],
  ['approved: write AdminUsers', assertFails(setDoc(doc(alice, 'Data/AdminUsers'), { Alice: true }, { merge: true }))],
  ['approved: other collection', assertFails(getDoc(doc(alice, 'Other/x')))]
]
let failed = 0
for (const [name, p] of cases) {
  try { await p; console.log('PASS', name) } catch (e) { failed++; console.log('FAIL', name, '-', e.message.split('\n')[0]) }
}
await env.cleanup()
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
