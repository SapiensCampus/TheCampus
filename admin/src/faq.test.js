import assert from 'node:assert'
import test from 'node:test'
import { faqToText, textToFaq } from './faq.js'

test('FAQ text round-trips, and a question without an answer keeps an empty answer', () => {
  const faq = [{ q: 'Cost?', a: 'Free.' }, { q: 'Time?', a: 'About 5 hours a week.' }]
  assert.deepStrictEqual(textToFaq(faqToText(faq)), faq)
  assert.deepStrictEqual(textToFaq('  Who?\nAlumni\nand pros.\n\n\n\nLonely question  \n'), [
    { q: 'Who?', a: 'Alumni and pros.' },
    { q: 'Lonely question', a: '' },
  ])
})
