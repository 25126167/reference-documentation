// 从可离线使用的目录生成部署文件。PDF 保持在当前仓库，不打包到网站脚本里。
import { readFileSync, mkdirSync, writeFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'
import assert from 'node:assert/strict'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')
const out = resolve(process.argv[2] || join(here, 'dist'))
const read = name => readFileSync(join(root, name), 'utf8')
const html = read('弹跳腿文献库/index.html')
const marker = 'const hosted=false, local='
assert.equal(html.split(marker).length, 2, '网页中找不到唯一的本地模式标记')
const hosted = html.replace(marker, 'const hosted=true, local=')
const bib = read('弹跳腿文献库/references.bib')
const { papers } = JSON.parse(html.split('<script id="dataset" type="application/json">')[1].split('</script>')[0])
const allowed = Object.create(null)
const labels = { o:'原文', t:'中文译文', b:'双语版' }
for (const p of papers) {
  for (const [kind, path, , size] of p.files) {
    if (kind === 'file') continue
    assert.ok(Object.hasOwn(labels, kind))
    assert.match(path, /^(Zotero|弹跳腿文献库)\/.+\.pdf$/i)
    assert.ok(!path.split('/').includes('..') && !path.includes('\\') && !Object.hasOwn(allowed, path), path)
    assert.equal(statSync(join(root, path)).size, size, path)
    const title = Array.from(p.title.replace(/[\x00-\x1f<>:"/\\|?*]/g, ' ').trim())
    while (Buffer.byteLength(title.join('')) > 186) title.pop()
    allowed[path] = [size, title.join('') + ' - ' + labels[kind] + '.pdf']
  }
}
const escaped = JSON.stringify(allowed).replace(/[<>&\u2028\u2029]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4,'0'))
const worker = read('网站/worker.js')
  .replace('__HOST_HTML__', () => JSON.stringify(hosted))
  .replace('__BIB__', () => JSON.stringify(bib))
  .replace('__ALLOW__', () => escaped)
mkdirSync(join(out, 'server'), {recursive:true})
writeFileSync(join(out, 'index.html'), hosted)
writeFileSync(join(out, 'references.bib'), bib)
writeFileSync(join(out, 'server/index.js'), worker)
console.log(papers.length + ' 条文献，' + Object.keys(allowed).length + ' 份 PDF')
