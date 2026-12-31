// 1. The empty box. An empty text becomes 0.
function readPrice(text) {
  const price = Number(text);
  if (Number.isNaN(price) || price < 0) return 'refused';
  return price;
}

// The fix: look for an empty text first.
function readPriceFixed(text) {
  if (text.trim() === '') return 'refused';
  return readPrice(text);
}

for (const text of ['', '   ', 'abc', '-5', '12.5']) {
  console.log(JSON.stringify(text), '-> before:', readPrice(text), '| after:', readPriceFixed(text));
}
