// 3. The same email, four times. A pattern with the letter g remembers where it stopped.
const isEmail = /^\S+@\S+\.\S+$/g;
console.log('before:', [1, 2, 3, 4].map(() => isEmail.test('sam@example.com')));

// The fix: for test(), delete the g.
const isEmailFixed = /^\S+@\S+\.\S+$/;
console.log('after: ', [1, 2, 3, 4].map(() => isEmailFixed.test('sam@example.com')));
