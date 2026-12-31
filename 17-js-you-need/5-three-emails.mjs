// 5. Three emails, and the second one fails. The others do not stop.
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const finished = [];

async function email(number, ms, fails) {
  await wait(ms);
  if (fails) throw new Error(`email ${number} failed`);
  finished.push(`email ${number}`);
  return `email ${number} ok`;
}

const jobs = () => [email(1, 50), email(2, 10, true), email(3, 80)];

try {
  await Promise.all(jobs());
} catch (error) {
  console.log('before: we only see:', error.message, '| finished now:', [...finished]);
}
await wait(150);
console.log('before: finished a moment later:', finished);

// The fix: allSettled shows every result.
const results = await Promise.allSettled(jobs());
console.log('after: ', results.map((result) => result.status));
