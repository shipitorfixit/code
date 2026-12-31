// 7. Is it in the cart? The same look is not the same object.
const cart = [{ id: 1, name: 'Lamp' }];

console.log('before:', cart.includes({ id: 1, name: 'Lamp' }));

// The fix: compare the id.
console.log('after: ', cart.some((item) => item.id === 1));
