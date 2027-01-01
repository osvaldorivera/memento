import re, json, subprocess, sys

# Load en dict from i18n.js via node
code = "global.window={}; " + open('i18n.js').read() + "\nJSON.stringify(window.MESTO_I18N.en)"
en = json.loads(subprocess.check_output(['node','-e',code]))

html = open('index.html').read()

# Simple strings: replace ">text<" or ">text" occurrences
simple = {k:v for k,v in en.items() if '{' not in v}
for k,v in simple.items():
    # match >v< possibly with whitespace
    pat = re.compile(r'>%s<' % re.escape(v))
    if pat.search(html):
        html = pat.sub(' data-i18n="%s">' % k, html)
    else:
        pat2 = re.compile(r'>%s(?=<)' % re.escape(v))
        if pat2.search(html):
            html = pat2.sub(' data-i18n="%s">' % k, html)
open('index.html','w').write(html)
print('done simple')
