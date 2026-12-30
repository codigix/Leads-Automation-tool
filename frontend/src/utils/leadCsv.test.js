import assert from 'node:assert/strict'
import { test } from 'node:test'
import { leadEmails, leadPhones, leadSources } from '../services/leads.js'
import { csvToLeads, leadsToCsv } from './leadCsv.js'
import { EMPTY_STORE, importLeads, savedLeads, setLeadStatus } from './leadStore.js'

test('exported leads can be imported again', () => {
  const csv = 'company name,Location,Email,Phone,Website,Rating,Status\r\n"Acme ""A"", Ltd","Line 1\nPune",A@x.in; b@x.in,+91 98,acme.in,4.5,converted'
  const [lead] = csvToLeads(leadsToCsv(csvToLeads(csv)))
  assert.deepEqual(
    [lead.name, lead.address, leadEmails(lead), leadPhones(lead), lead.website, lead.rating, lead.status, leadSources(lead)],
    ['Acme "A", Ltd', 'Line 1\nPune', ['a@x.in', 'b@x.in'], ['+91 98'], 'https://acme.in/', 4.5, 'Converted', ['Imported']],
  )
})

test('formulas are defused on export and unsafe or invalid values dropped on import', () => {
  const [lead] = csvToLeads('Company Name,Website,Rating,Status\n=1+1,javascript:alert(1),99,Bogus\n,no-name.in,,')
  assert.match(leadsToCsv([lead]), /"'=1\+1"/)
  assert.deepEqual([lead.website, lead.rating, lead.status], [null, null, 'New'])
})

test('a file without company names is refused', () => {
  for (const text of ['', 'a,b\n1,2']) assert.throws(() => csvToLeads(text), /Company Name/)
})

test('importing again keeps the saved lead', () => {
  const rows = csvToLeads('Company Name\nAcme\nacme\nBeta')
  let store = importLeads(EMPTY_STORE, rows, 'day1')
  store = setLeadStatus(store, 'import:acme|', 'Converted', 'day2')
  store = importLeads(store, rows, 'day3')
  assert.deepEqual(savedLeads(store).map((l) => [l.name, l.status, l.savedAt]), [['Acme', 'Converted', 'day1'], ['Beta', 'New', 'day1']])
})
