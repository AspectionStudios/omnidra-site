// Usage: node src/calendar/verify.cjs original.html [packed.html]
// Execute only the decoder from the trusted calendar source. Compare signed zeros too.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const original = fs.readFileSync(process.argv[2], 'utf8');
const packed = fs.readFileSync(process.argv[3] || 'bay-calendar/index.html', 'utf8');
function dataset(html, id) {
  return html.split('id="'+id+'">')[1].split('</script>')[0];
}
const start = packed.indexOf('const bayDataset =');
const source = packed.slice(start, packed.indexOf('document.addEventListener', start));
const decode = new Function('document', source+';return bayDataset')({
  getElementById: id => ({textContent:dataset(packed,id)})
});
for (const id of ['pop7','cities75','paleo7','borders7']) {
  assert.deepStrictEqual(decode(id), JSON.parse(dataset(original,id)));
  assert.strictEqual(decode(id), decode(id));
  console.log(id, 'verified');
}
