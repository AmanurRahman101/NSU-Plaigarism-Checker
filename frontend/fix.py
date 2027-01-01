import re
with open('src/pages/CheckPage.tsx', 'r', encoding='utf-8') as f: text = f.read()
import json
if target in text:
    with open('src/pages/CheckPage.tsx', 'w', encoding='utf-8') as f: f.write(text.replace(target, replace))
    print('Replaced!')
else:
    print('Target not found')
