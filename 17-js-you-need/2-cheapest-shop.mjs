// 2. The cheapest shop. toFixed gives you text, and text is compared one character at a time.
const shops = [{ name: 'Shop A', price: 10 }, { name: 'Shop B', price: 9.5 }];

function cheapest(list) {
  let best = list[0];
  for (const shop of list) if (shop.price < best.price) best = shop;
  return best;
}

const pretty = shops.map((shop) => ({ ...shop, price: shop.price.toFixed(2) }));
console.log('before:', cheapest(pretty));
console.log('"9.50" < "10.00" is', '9.50' < '10.00');

// The fix: compare real numbers, and use toFixed only to show them.
const best = cheapest(shops);
console.log('after: ', best.name, best.price.toFixed(2));
