import re, subprocess, json, sys

# Extract en dict via node
code = "globalThis.window={}; " + require('fs').readFileSync('i18n.js','utf8') + "\nJSON.stringify(window.MESTO_I18N.en)"
en = json.loads(subprocess.check_output(['node','-e',code]))

def patch_file(path):
    html = open(path).read()
    for k,v in en.items():
        if '{' in v:  # skip parameterized
            continue
        # find text node containing v
        pat = re.compile(r'>%s<' % re.escape(v))
        if pat.search(html):
            html = pat.sub(' data-i18n="%s">' % k, html)
    open(path,'w').write(html)

patch_file('index.html')
patch_file('web/controls.html')
print('patched')
