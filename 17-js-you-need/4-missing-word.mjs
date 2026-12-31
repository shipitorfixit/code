// 4. The missing word. Without "await", the catch does not run.
const save = async () => { throw new Error('server is down'); };

async function send() {
  try { return save(); } catch { return 'Please try again'; }
}

// The fix: return await.
async function sendFixed() {
  try { return await save(); } catch { return 'Please try again'; }
}

console.log('before:', await send().catch((error) => 'not caught inside: ' + error.message));
console.log('after: ', await sendFixed());
