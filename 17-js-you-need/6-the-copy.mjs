// 6. The copy. JSON changes some things, and there is no error.
const order = {
  id: 7,
  date: new Date('2027-01-02T10:00:00Z'),
  note: undefined,
  tags: new Set(['gift', 'fragile']),
  total: NaN,
};

const show = (copy) => ({
  dateIsDate: copy.date instanceof Date,
  hasNote: 'note' in copy,
  tags: copy.tags instanceof Set ? [...copy.tags] : copy.tags,
  total: copy.total,
});

console.log('before:', show(JSON.parse(JSON.stringify(order))));

// The fix: structuredClone.
console.log('after: ', show(structuredClone(order)));
